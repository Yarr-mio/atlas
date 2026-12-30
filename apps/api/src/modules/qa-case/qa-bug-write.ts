import { HttpStatus } from '@nestjs/common';
import {
  type CreateQaBugInput,
  ErrorCode,
  QaBugIntent,
  QaBugKind,
  type QaBugOwnerPart,
  qaBugSeverityOf,
  QaBugStatus,
  qaBugSubmitReady,
  qaBugUrgentOf,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { memberName } from '@/modules/qa-case/qa-bug-flow.ts';
import {
  resolveBugLinks,
  type ResolvedBugLink,
} from '@/modules/qa-case/qa-bug-links.ts';

const SUBMIT_INVALID = '제목, 기능 영역, 심각도를 입력해 주세요.';
const CASE_INVALID = '같은 프로젝트의 QA 건만 연결할 수 있습니다.';
const ASSET_INVALID = '업로드가 확인된 같은 프로젝트 파일만 붙일 수 있습니다.';

export type WriteTx = Pick<
  TenantClient,
  | '$queryRaw'
  | 'project'
  | 'qaBugReport'
  | 'qaBugReportLink'
  | 'qaBugReportAttachment'
  | 'qaCase'
  | 'qaTcWorkbook'
  | 'anchor'
  | 'devDoc'
  | 'devBranch'
  | 'asset'
  | 'qaBugActivity'
  | 'qaBugFix'
  | 'qaCaseAssignee'
  | 'inboxItem'
  | 'workspaceMember'
>;

export function blank(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function writeStatus(
  input: CreateQaBugInput,
): 'awaiting_fix' | 'drafting' {
  return input.intent === QaBugIntent.enum.submit
    ? QaBugStatus.enum.awaiting_fix
    : QaBugStatus.enum.drafting;
}

/** 올릴 때 필요한 칸 확인, 임시 저장은 통과 */
export function assertSubmitReady(input: CreateQaBugInput): void {
  if (
    input.intent === QaBugIntent.enum.submit &&
    !qaBugSubmitReady({ ...input, severity: qaBugSeverityOf(input) })
  ) {
    throw new AppError(
      ErrorCode.QaBugSubmitInvalid,
      HttpStatus.BAD_REQUEST,
      SUBMIT_INVALID,
    );
  }
}

/** 종류와 상관없이 같은 칸의 저장 값, 보내지 않은 담당 파트는 저장된 값 유지 */
export function commonFields(
  input: Pick<
    CreateQaBugInput,
    | 'kind'
    | 'title'
    | 'featureArea'
    | 'severity'
    | 'environment'
    | 'ownerPart'
    | 'urgent'
  >,
  storedPart: QaBugOwnerPart | null = null,
) {
  return {
    kind: input.kind,
    title: input.title,
    featureArea: blank(input.featureArea),
    severity: qaBugSeverityOf(input),
    environment: input.environment ?? null,
    ownerPart: input.ownerPart === undefined ? storedPart : input.ownerPart,
    urgent: qaBugUrgentOf(input),
  };
}

/** 담당 개발자와 올릴 때 남기는 지정한 사람 */
export function assigneeFields(
  input: CreateQaBugInput,
  userId: string,
  storedId: string | null = null,
) {
  const assigneeId =
    input.assigneeId === undefined ? storedId : input.assigneeId;
  const assigned =
    assigneeId !== null && input.intent === QaBugIntent.enum.submit;
  return { assigneeId, assignedById: assigned ? userId : null };
}

/** 종류별 저장 값, 다른 종류의 칸은 비움, 장애 전용 칸은 쓰지 않음 */
export function kindFields(input: CreateQaBugInput) {
  const empty = {
    deviceInfo: null as string | null,
    repro: null as CreateQaBugInput extends { repro?: infer R } ? R : never,
    reproSteps: null as string | null,
    expectedResult: null as string | null,
    actualResult: null as string | null,
    currentUi: null as string | null,
    expectedAfter: null as string | null,
    wantedChange: null as string | null,
    requestReason: null as string | null,
    keepImpact: null as string | null,
  };
  if (input.kind === QaBugKind.enum.bug) {
    return {
      ...empty,
      deviceInfo: blank(input.deviceInfo),
      repro: input.repro ?? null,
      reproSteps: blank(input.reproSteps),
      expectedResult: blank(input.expectedResult),
      actualResult: blank(input.actualResult),
    };
  }
  if (input.kind === QaBugKind.enum.improvement) {
    return {
      ...empty,
      currentUi: blank(input.currentUi),
      expectedAfter: blank(input.expectedAfter),
      wantedChange: blank(input.wantedChange),
      requestReason: blank(input.requestReason),
      keepImpact: blank(input.keepImpact),
    };
  }
  return empty;
}

export async function caseSeq(
  tx: WriteTx,
  projectId: string,
  qaCaseId: string | null | undefined,
): Promise<number | null> {
  if (qaCaseId === undefined || qaCaseId === null) {
    return null;
  }
  const row = await tx.qaCase.findFirst({
    where: { id: qaCaseId, projectId },
    select: { seq: true },
  });
  if (!row) {
    throw new AppError(
      ErrorCode.QaBugLinkInvalid,
      HttpStatus.BAD_REQUEST,
      CASE_INVALID,
    );
  }
  return row.seq;
}

export async function assertAssets(
  tx: WriteTx,
  projectId: string,
  attachments: readonly { assetId: string }[],
): Promise<void> {
  if (attachments.length === 0) {
    return;
  }
  const ids = attachments.map((item) => item.assetId);
  const rows = await tx.asset.findMany({
    where: {
      id: { in: ids },
      projectId,
      verifiedAt: { not: null },
    },
    select: { id: true },
  });
  if (rows.length !== new Set(ids).size) {
    throw new AppError(
      ErrorCode.QaBugLinkInvalid,
      HttpStatus.BAD_REQUEST,
      ASSET_INVALID,
    );
  }
}

export async function replaceLinks(
  tx: WriteTx,
  workspaceId: string,
  bugReportId: string,
  links: readonly ResolvedBugLink[],
): Promise<void> {
  await tx.qaBugReportLink.deleteMany({ where: { bugReportId } });
  if (links.length === 0) {
    return;
  }
  await tx.qaBugReportLink.createMany({
    data: links.map((link, pos) => ({
      workspaceId,
      bugReportId,
      pos,
      ...link,
    })),
  });
}

export async function replaceAttachments(
  tx: WriteTx,
  workspaceId: string,
  bugReportId: string,
  attachments: readonly { assetId: string; fileName: string }[],
): Promise<void> {
  await tx.qaBugReportAttachment.deleteMany({ where: { bugReportId } });
  if (attachments.length === 0) {
    return;
  }
  await tx.qaBugReportAttachment.createMany({
    data: attachments.map((item, pos) => ({
      workspaceId,
      bugReportId,
      assetId: item.assetId,
      fileName: item.fileName,
      pos,
    })),
  });
}

export async function prepareWrite(
  tx: WriteTx,
  projectId: string,
  input: CreateQaBugInput,
) {
  const seq = await caseSeq(tx, projectId, input.qaCaseId);
  const links = await resolveBugLinks(tx, projectId, input.links ?? []);
  await assertAssets(tx, projectId, input.attachments ?? []);
  if (input.assigneeId) {
    await memberName(tx, input.assigneeId);
  }
  return { seq, links };
}

export function missingProject(): AppError {
  return notFoundError('프로젝트를 찾을 수 없습니다.');
}

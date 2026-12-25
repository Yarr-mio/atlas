import {
  type CommentQaBugInput,
  type FixQaBugInput,
  QaBugKind,
  QaBugLinkKind,
  QaBugReverifyResult,
  qaBugRoundLabel,
  QaBugStatus,
  type ReverifyQaBugInput,
} from '@polaris/schema';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import {
  type FlowActor,
  type FlowTx,
  loadOpen,
  memberName,
  reload,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  actionForbidden,
  assertActor,
  assertStatus,
  assertTester,
  assertWritableKind,
  bugNotFound,
  causeMissing,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { notifyQaBug, QA_BUG_INBOX } from '@/modules/qa-case/qa-bug-inbox.ts';
import { resolveBugLinks } from '@/modules/qa-case/qa-bug-links.ts';
import type { QaBugDetailRow } from '@/modules/qa-case/qa-bug-detail-view.ts';
import { BUG_DETAIL_INCLUDE } from '@/modules/qa-case/qa-bug-view.ts';
import { blank } from '@/modules/qa-case/qa-bug-write.ts';

function blankVia(via: string | null | undefined): string | null {
  if (via === undefined || via === null) {
    return null;
  }
  const trimmed = via.trim();
  return trimmed === '' ? null : trimmed;
}

/** 수정함, 회차 해결 기록, MCP가 재사용할 함수 */
export async function fixBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: FixQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertActor(actor.userId, current.assigneeId);
  assertStatus(current.status, [QaBugStatus.enum.fixing]);
  const cause = blank(input.cause);
  if (current.kind === QaBugKind.enum.bug && !cause) {
    throw causeMissing();
  }
  const verifier = await verifierOf(tx, current, input.verifierId);
  const round = current.fixes.length + 1;
  const links = await resolveFixLinks(tx, actor.projectId, input.links ?? []);
  await tx.qaBugFix.create({
    data: {
      workspaceId: actor.workspaceId,
      bugReportId: current.id,
      round,
      cause: cause ?? '',
      action: input.action,
      extraAction: blank(input.extraAction),
      deploy: blank(input.deploy),
      links,
      via: blankVia(input.via),
      verifierId: verifier.id,
      createdBy: actor.userId,
    },
  });
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: {
      status: QaBugStatus.enum.awaiting_reverify,
      ...(current.kind === QaBugKind.enum.incident
        ? { rootAction: input.action }
        : {}),
    },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via,
    body: fixBody(current.kind, round, [
      ...links.map((item) => item.label),
      `2차 테스트 요청 ${verifier.name}`,
    ]),
  });
  const recipients = await notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    candidateIds: [verifier.id],
    kind: QA_BUG_INBOX.reverify,
  });
  return { row: await reload(tx, current.id), recipients };
}

async function resolveFixLinks(
  tx: FlowTx,
  projectId: string,
  links: NonNullable<FixQaBugInput['links']>,
) {
  const resolved = await resolveBugLinks(tx, projectId, links);
  return resolved.map((link) =>
    link.kind === QaBugLinkKind.enum.branch
      ? {
          kind: QaBugLinkKind.enum.branch,
          label: link.label,
          devBranchId: link.devBranchId!,
        }
      : {
          kind: QaBugLinkKind.enum.github_pr,
          label: link.label,
          url: link.githubUrl!,
        },
  );
}

/** 2차 테스트 요청 대상, 고르지 않으면 보고한 사람 */
async function verifierOf(
  tx: FlowTx,
  current: QaBugDetailRow,
  verifierId: string | undefined,
): Promise<{ id: string; name: string }> {
  return verifierId === undefined
    ? current.creator
    : { id: verifierId, name: await memberName(tx, verifierId) };
}

function fixBody(
  kind: QaBugKind,
  round: number,
  labels: readonly string[],
): string {
  const done =
    kind === QaBugKind.enum.incident ? '근본 조치를 기록했습니다' : '수정함';
  return [done, qaBugRoundLabel(kind, round), ...labels].join(' · ');
}

/** 재검증 결과, MCP가 재사용할 함수 */
export async function reverifyBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: ReverifyQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[]; passed: boolean }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertTester(actor.userId, {
    assigneeId: current.assigneeId,
    verifierId: current.fixes.at(-1)?.verifier?.id ?? current.createdBy,
  });
  assertStatus(current.status, [QaBugStatus.enum.awaiting_reverify]);
  if (input.result === QaBugReverifyResult.enum.pass) {
    return passReverify(tx, actor, current, input);
  }
  return failReverify(tx, actor, current, input);
}

/** 재검증 통과 기록, 메모는 입력했을 때만 추가 */
function passBody(input: ReverifyQaBugInput): string {
  const memo = blank(input.memo);
  return [
    '재검증을 통과했습니다',
    `환경 ${input.environment.toUpperCase()}`,
    ...(memo ? [memo] : []),
  ].join(' · ');
}

async function passReverify(
  tx: FlowTx,
  actor: FlowActor,
  current: QaBugDetailRow,
  input: ReverifyQaBugInput,
) {
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.done },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via,
    body: passBody(input),
  });
  return { row: await reload(tx, current.id), recipients: [], passed: true };
}

async function saveFail(
  tx: FlowTx,
  current: QaBugDetailRow,
  fail: {
    userId: string;
    environment: ReverifyQaBugInput['environment'];
    memo: string;
  },
) {
  const latest = current.fixes.at(-1);
  if (!latest) {
    return;
  }
  await tx.qaBugFix.update({
    where: { id: latest.id },
    data: {
      failMemo: fail.memo,
      failEnvironment: fail.environment,
      failBy: fail.userId,
    },
  });
}

async function failReverify(
  tx: FlowTx,
  actor: FlowActor,
  current: QaBugDetailRow,
  input: ReverifyQaBugInput,
) {
  const memo = blank(input.memo);
  if (!memo) {
    throw actionForbidden();
  }
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.awaiting_fix, reopened: true },
  });
  await saveFail(tx, current, {
    userId: actor.userId,
    environment: input.environment,
    memo,
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via ?? input.environment.toUpperCase(),
    body: `재검증 실패 · ${memo}`,
  });
  const recipients = current.assigneeId
    ? await notifyQaBug(tx, {
        workspaceId: actor.workspaceId,
        bugReportId: current.id,
        actorId: actor.userId,
        candidateIds: [current.assigneeId],
        kind: QA_BUG_INBOX.reopened,
      })
    : [];
  return { row: await reload(tx, current.id), recipients, passed: false };
}

/** 기록 남기기, 멘션된 팀원에게 알림 */
export async function commentBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: CommentQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const row = await tx.qaBugReport.findFirst({
    where: { id: bugId, projectId: actor.projectId },
    include: BUG_DETAIL_INCLUDE,
  });
  if (
    !row ||
    (row.status === QaBugStatus.enum.drafting && row.createdBy !== actor.userId)
  ) {
    throw bugNotFound();
  }
  assertWritableKind(row.kind);
  const mentioned = await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: row.id,
    actorId: actor.userId,
    via: input.via,
    body: input.body,
  });
  const recipients =
    row.status === QaBugStatus.enum.drafting
      ? []
      : await notifyQaBug(tx, {
          workspaceId: actor.workspaceId,
          bugReportId: row.id,
          actorId: actor.userId,
          candidateIds: mentioned,
          kind: QA_BUG_INBOX.mention,
        });
  return { row: await reload(tx, row.id), recipients };
}

export async function noteMissingTc(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
): Promise<QaBugDetailRow> {
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: bugId,
    actorId: actor.userId,
    body: '연결 TC 행이 없어 리포트만 완료함',
  });
  return reload(tx, bugId);
}

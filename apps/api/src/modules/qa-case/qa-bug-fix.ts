import {
  type CommentQaBugInput,
  type FixQaBugInput,
  QaBugLinkKind,
  QaBugReverifyResult,
  QaBugStatus,
  type ReverifyQaBugInput,
} from '@polaris/schema';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import {
  type FlowActor,
  type FlowTx,
  loadOpen,
  reload,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  actionForbidden,
  assertActor,
  assertStatus,
  bugNotFound,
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
  const round = current.fixes.length + 1;
  const links = await resolveFixLinks(tx, actor.projectId, input.links ?? []);
  await tx.qaBugFix.create({
    data: {
      workspaceId: actor.workspaceId,
      bugReportId: current.id,
      round,
      cause: input.cause,
      action: input.action,
      extraAction: blank(input.extraAction),
      deploy: blank(input.deploy),
      links,
      via: blankVia(input.via),
      createdBy: actor.userId,
    },
  });
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.awaiting_reverify },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via,
    body: fixBody(
      round,
      links.map((item) => item.label),
    ),
  });
  const recipients = await notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    candidateIds: [current.createdBy],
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

function fixBody(round: number, labels: readonly string[]): string {
  const extra = labels.length > 0 ? ` · ${labels.join(' · ')}` : '';
  return `수정함 · ${round}차 해결${extra}`;
}

/** 재검증 결과, MCP가 재사용할 함수 */
export async function reverifyBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: ReverifyQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[]; passed: boolean }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertActor(actor.userId, current.createdBy);
  assertStatus(current.status, [QaBugStatus.enum.awaiting_reverify]);
  if (input.result === QaBugReverifyResult.enum.pass) {
    return passReverify(tx, actor, current, input);
  }
  return failReverify(tx, actor, current, input);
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
    body: `재검증을 통과했습니다 · ${input.environment.toUpperCase()}`,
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

/** 기록 남기기 */
export async function commentBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: CommentQaBugInput,
): Promise<QaBugDetailRow> {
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
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: row.id,
    actorId: actor.userId,
    via: input.via,
    body: input.body,
  });
  return reload(tx, row.id);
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

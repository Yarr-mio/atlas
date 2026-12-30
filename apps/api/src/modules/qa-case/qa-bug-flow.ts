import {
  type AssignQaBugInput,
  type NeedsReproQaBugInput,
  QA_BUG_ASSIGNABLE,
  QA_BUG_REPRO_REASON_LABEL,
  QaBugActivityType,
  QaBugStatus,
  type StartFixQaBugInput,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import {
  assertActor,
  assertStatus,
  assertWritableKind,
  assigneeInvalid,
  bugNotFound,
  statusConflict,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { notifyQaBug, QA_BUG_INBOX } from '@/modules/qa-case/qa-bug-inbox.ts';
import type { QaBugDetailRow } from '@/modules/qa-case/qa-bug-detail-view.ts';
import { BUG_DETAIL_INCLUDE } from '@/modules/qa-case/qa-bug-view.ts';

export type FlowTx = Pick<
  TenantClient,
  | 'qaBugReport'
  | 'qaBugFix'
  | 'qaBugActivity'
  | 'qaBugReportLink'
  | 'workspaceMember'
  | 'qaCase'
  | 'qaCaseAssignee'
  | 'inboxItem'
  | 'devBranch'
  | 'qaTcWorkbook'
  | 'anchor'
  | 'devDoc'
>;

export interface FlowActor {
  workspaceId: string;
  userId: string;
  projectId: string;
  /** 에이전트가 대신 한 처리의 연결 이름 */
  via?: string | null;
}

const START_FROM = [
  QaBugStatus.enum.awaiting_fix,
  QaBugStatus.enum.needs_repro,
];
const REPRO_FROM = [QaBugStatus.enum.awaiting_fix, QaBugStatus.enum.fixing];

/** 상태나 내용을 바꿀 리포트, 작성 중은 없는 것으로 답하고 장애 종류는 거절 */
export async function loadOpen(
  tx: FlowTx,
  projectId: string,
  bugId: string,
): Promise<QaBugDetailRow> {
  const row = await tx.qaBugReport.findFirst({
    where: { id: bugId, projectId },
    include: BUG_DETAIL_INCLUDE,
  });
  if (!row || row.status === QaBugStatus.enum.drafting) {
    throw bugNotFound();
  }
  assertWritableKind(row.kind);
  return row;
}

export async function reload(
  tx: FlowTx,
  bugId: string,
): Promise<QaBugDetailRow> {
  return await tx.qaBugReport.findFirstOrThrow({
    where: { id: bugId },
    include: BUG_DETAIL_INCLUDE,
  });
}

/** 올리기 기록과 담당 유무에 따른 알림 */
export async function afterSubmit(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
): Promise<string[]> {
  const row = await tx.qaBugReport.findFirst({
    where: { id: bugId, projectId: actor.projectId },
  });
  if (!row || row.status === QaBugStatus.enum.drafting) {
    return [];
  }
  const name = row.assigneeId ? await memberName(tx, row.assigneeId) : null;
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: bugId,
    actorId: actor.userId,
    via: actor.via ?? null,
    body:
      name === null
        ? '리포트를 올렸습니다'
        : `리포트를 올리고 ${name}에게 할당했습니다`,
  });
  return row.assigneeId
    ? notifyAssigned(tx, actor, bugId, row.assigneeId)
    : notifyNeedsAssign(tx, actor, row);
}

/** 담당 개발자에게 보내는 지정 알림 */
function notifyAssigned(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  assigneeId: string,
): Promise<string[]> {
  return notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: bugId,
    actorId: actor.userId,
    candidateIds: [assigneeId],
    kind: QA_BUG_INBOX.assigned,
  });
}

/** 담당 없는 리포트의 할당 필요 알림, 받는 사람은 QA 건을 만든 사람, 그 사람이 직접 한 일이면 QA 건 담당자 */
export async function notifyNeedsAssign(
  tx: FlowTx,
  actor: FlowActor,
  row: { id: string; assigneeId: string | null; qaCaseId: string | null },
): Promise<string[]> {
  if (row.assigneeId || !row.qaCaseId) {
    return [];
  }
  const recipientIds = await assignerCandidates(tx, row.qaCaseId, actor.userId);
  return notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: row.id,
    actorId: actor.userId,
    candidateIds: recipientIds,
    kind: QA_BUG_INBOX.needsAssign,
  });
}

/** QA 건을 만든 사람, 본인이거나 팀에서 빠졌으면 QA 건 담당자 */
/** QA 건을 만든 사람, 본인이 한 일이거나 팀에서 빠졌으면 담당자 */
export async function assignerCandidates(
  tx: Pick<TenantClient, 'qaCase' | 'workspaceMember'>,
  qaCaseId: string,
  actorId: string,
): Promise<string[]> {
  const qaCase = await tx.qaCase.findFirst({
    where: { id: qaCaseId },
    select: { createdBy: true, assignees: { select: { userId: true } } },
  });
  if (!qaCase) {
    return [];
  }
  const creator =
    qaCase.createdBy === actorId
      ? null
      : await tx.workspaceMember.findFirst({
          where: { userId: qaCase.createdBy },
          select: { userId: true },
        });
  return creator
    ? [creator.userId]
    : qaCase.assignees.map((item) => item.userId);
}

/** 같은 팀 팀원 이름, 팀원이 아니면 거절 */
export async function memberName(
  tx: Pick<FlowTx, 'workspaceMember'>,
  userId: string,
): Promise<string> {
  const member = await tx.workspaceMember.findFirst({
    where: { userId },
    include: { user: { select: { name: true } } },
  });
  if (!member) {
    throw assigneeInvalid();
  }
  return member.user.name;
}

/** 담당 개발자 지정 */
export async function assignBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: AssignQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  if (current.assigneeId) {
    throw statusConflict();
  }
  assertStatus(current.status, QA_BUG_ASSIGNABLE);
  const name = await memberName(tx, input.assigneeId);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: {
      assigneeId: input.assigneeId,
      assignedById: actor.userId,
      status: QaBugStatus.enum.awaiting_fix,
    },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via,
    body: `${name}에게 할당했습니다`,
  });
  const recipients = await notifyAssigned(
    tx,
    actor,
    current.id,
    input.assigneeId,
  );
  return { row: await reload(tx, current.id), recipients };
}

/** 재현 필요로 돌려보냄 */
export async function needsReproBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: NeedsReproQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertActor(actor.userId, current.assigneeId);
  assertStatus(current.status, REPRO_FROM);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.needs_repro },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via,
    body: `재현 필요 · ${QA_BUG_REPRO_REASON_LABEL[input.reason]} · ${input.memo}`,
    detail: {
      type: QaBugActivityType.ReproRequest,
      reason: input.reason,
      memo: input.memo,
    },
  });
  const recipients = await notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    candidateIds: [current.createdBy],
    kind: QA_BUG_INBOX.needsRepro,
  });
  return { row: await reload(tx, current.id), recipients };
}

/** 수정 시작 */
export async function startFixBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: StartFixQaBugInput,
): Promise<QaBugDetailRow> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertActor(actor.userId, current.assigneeId);
  assertStatus(current.status, START_FROM);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: { status: QaBugStatus.enum.fixing },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via,
    body: '수정을 시작했습니다',
  });
  return reload(tx, current.id);
}

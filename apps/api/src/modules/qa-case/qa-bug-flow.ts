import {
  type AssignQaBugInput,
  type NeedsReproQaBugInput,
  QA_BUG_ASSIGNABLE,
  QA_BUG_REPRO_REASON_LABEL,
  QaBugActivityType,
  QaBugChangeField,
  QaBugKind,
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

/** 올리기 뒤 기록과 담당 없는 할당 알림 */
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
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: bugId,
    actorId: actor.userId,
    body: '리포트를 올렸습니다',
  });
  if (row.urgentAction) {
    await writeUrgentAction(tx, actor, {
      id: bugId,
      before: null,
      after: row.urgentAction,
    });
  }
  return notifyNeedsAssign(tx, actor, row);
}

/** 긴급 조치 기록, 이전 값과 함께 저장 */
export async function writeUrgentAction(
  tx: FlowTx,
  actor: FlowActor,
  change: {
    id: string;
    before: string | null;
    after: string;
  },
): Promise<void> {
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: change.id,
    actorId: actor.userId,
    body: '긴급 조치를 기록했습니다',
    detail: {
      type: QaBugActivityType.UrgentAction,
      changes: [
        {
          field: QaBugChangeField.enum.urgent_action,
          before: change.before,
          after: change.after,
        },
      ],
    },
  });
}

/** 담당이 정해진 뒤 상태, 긴급 조치를 기록한 장애는 수정 중 유지 */
export function assignedStatus(row: {
  kind: QaBugKind;
  status: QaBugStatus;
  urgentAction: string | null;
}): QaBugStatus {
  return row.kind === QaBugKind.enum.incident &&
    row.status === QaBugStatus.enum.fixing &&
    row.urgentAction !== null
    ? QaBugStatus.enum.fixing
    : QaBugStatus.enum.awaiting_fix;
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
export async function memberName(tx: FlowTx, userId: string): Promise<string> {
  const member = await tx.workspaceMember.findFirst({
    where: { userId },
    include: { user: { select: { name: true } } },
  });
  if (!member) {
    throw assigneeInvalid();
  }
  return member.user.name;
}

/** 담당 개발자 지정, 웹 전용 */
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
      status: assignedStatus(current),
    },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: input.via,
    body: `${name}에게 할당했습니다`,
  });
  const recipients = await notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    candidateIds: [input.assigneeId],
    kind: QA_BUG_INBOX.assigned,
  });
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

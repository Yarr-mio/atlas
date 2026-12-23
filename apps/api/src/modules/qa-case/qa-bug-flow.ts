import {
  type AssignQaBugInput,
  type NeedsReproQaBugInput,
  QaBugStatus,
  type StartFixQaBugInput,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import {
  assertActor,
  assertStatus,
  ASSIGNABLE,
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
  if (row.assigneeId || !row.qaCaseId) {
    return [];
  }
  const assignees = await tx.qaCaseAssignee.findMany({
    where: { qaCaseId: row.qaCaseId },
    select: { userId: true },
  });
  return notifyQaBug(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: bugId,
    actorId: actor.userId,
    candidateIds: assignees.map((item) => item.userId),
    kind: QA_BUG_INBOX.needsAssign,
  });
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
  assertStatus(current.status, ASSIGNABLE);
  const member = await tx.workspaceMember.findFirst({
    where: { userId: input.assigneeId },
    include: { user: { select: { name: true } } },
  });
  if (!member) {
    throw assigneeInvalid();
  }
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
    body: `${member.user.name}에게 할당했습니다`,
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
    body: input.memo,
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

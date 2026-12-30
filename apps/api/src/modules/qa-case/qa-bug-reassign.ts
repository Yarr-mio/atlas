import {
  QA_BUG_ASSIGNABLE,
  QaBugStatus,
  type ReassignQaBugInput,
} from '@polaris/schema';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import type { QaBugDetailRow } from '@/modules/qa-case/qa-bug-detail-view.ts';
import {
  type FlowActor,
  type FlowTx,
  loadOpen,
  memberName,
  reload,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  assertStatus,
  statusConflict,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { notifyQaBug, QA_BUG_INBOX } from '@/modules/qa-case/qa-bug-inbox.ts';

/** 팀원 누구나 가능하고 재검증 대기가 아니면 수정 대기로 돌리는 담당 바꾸기 */
export async function reassignBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: ReassignQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertStatus(current.status, QA_BUG_ASSIGNABLE);
  if (!current.assignee || current.assignee.id === input.assigneeId) {
    throw statusConflict();
  }
  const name = await memberName(tx, input.assigneeId);
  // 그 사이 담당이나 상태가 바뀌었으면 갱신 0건
  const { count } = await tx.qaBugReport.updateMany({
    where: {
      id: current.id,
      assigneeId: current.assignee.id,
      status: current.status,
    },
    data: {
      assigneeId: input.assigneeId,
      assignedById: actor.userId,
      status:
        current.status === QaBugStatus.enum.awaiting_reverify
          ? current.status
          : QaBugStatus.enum.awaiting_fix,
    },
  });
  if (count === 0) {
    throw statusConflict();
  }
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    via: actor.via ?? null,
    body: `담당 개발자를 바꿨습니다 · ${current.assignee.name} → ${name}`,
  });
  const recipients = await notifyReassigned(tx, actor, {
    bugId: current.id,
    reporterId: current.createdBy,
    previousId: current.assignee.id,
    nextId: input.assigneeId,
  });
  return { row: await reload(tx, current.id), recipients };
}

/** 새 담당자는 담당 지정, 보고자와 이전 담당자는 담당 변경 알림 */
async function notifyReassigned(
  tx: FlowTx,
  actor: FlowActor,
  change: {
    bugId: string;
    reporterId: string;
    previousId: string;
    nextId: string;
  },
): Promise<string[]> {
  const notice = {
    workspaceId: actor.workspaceId,
    bugReportId: change.bugId,
    actorId: actor.userId,
  };
  const assigned = await notifyQaBug(tx, {
    ...notice,
    candidateIds: [change.nextId],
    kind: QA_BUG_INBOX.assigned,
  });
  const changed = await notifyQaBug(tx, {
    ...notice,
    candidateIds: [change.reporterId, change.previousId].filter(
      (id) => id !== change.nextId,
    ),
    kind: QA_BUG_INBOX.reassigned,
  });
  return [...assigned, ...changed];
}

import {
  QA_BUG_ASSIGNABLE,
  QaBugStatus,
  type ReassignQaBugInput,
} from '@polaris/schema';
import { writeBugActivity } from '@/modules/qa-case/qa-bug-activity.ts';
import type { QaBugDetailRow } from '@/modules/qa-case/qa-bug-detail-view.ts';
import {
  assignedStatus,
  type FlowActor,
  type FlowTx,
  loadOpen,
  memberName,
  reload,
} from '@/modules/qa-case/qa-bug-flow.ts';
import {
  assertAssigner,
  assertStatus,
  statusConflict,
} from '@/modules/qa-case/qa-bug-guard.ts';
import { notifyQaBug, QA_BUG_INBOX } from '@/modules/qa-case/qa-bug-inbox.ts';

/** 담당 바꾸기, 재검증 대기는 상태 유지, 긴급 조치를 기록한 장애는 수정 중 유지, 나머지는 수정 대기로 전환 */
export async function reassignBug(
  tx: FlowTx,
  actor: FlowActor,
  bugId: string,
  input: ReassignQaBugInput,
): Promise<{ row: QaBugDetailRow; recipients: string[] }> {
  const current = await loadOpen(tx, actor.projectId, bugId);
  assertAssigner(actor.userId, current.assigner?.id ?? null);
  assertStatus(current.status, QA_BUG_ASSIGNABLE);
  if (!current.assignee || current.assignee.id === input.assigneeId) {
    throw statusConflict();
  }
  const name = await memberName(tx, input.assigneeId);
  await tx.qaBugReport.update({
    where: { id: current.id },
    data: {
      assigneeId: input.assigneeId,
      assignedById: actor.userId,
      status:
        current.status === QaBugStatus.enum.awaiting_reverify
          ? current.status
          : assignedStatus(current),
    },
  });
  await writeBugActivity(tx, {
    workspaceId: actor.workspaceId,
    bugReportId: current.id,
    actorId: actor.userId,
    body: `담당 개발자를 바꿨습니다 · ${current.assignee.name} → ${name}`,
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

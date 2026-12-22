import { InboxKind, SseOp } from '@polaris/schema';
import { type Change, inboxItemChanged } from '@/infra/realtime/index.ts';
import { deliverInbox, type InboxTx } from '@/modules/inbox/inbox-delivery.ts';

export interface QaAssignedNotice {
  workspaceId: string;
  qaCaseId: string;
  actorId: string;
  assigneeIds: readonly string[];
}

/** qa_case_assigned: 만들기 때 지정한 담당자에게 보내며 만든 사람 자신은 빠짐 */
export function notifyQaAssigned(
  tx: InboxTx,
  { workspaceId, qaCaseId, actorId, assigneeIds }: QaAssignedNotice,
): Promise<string[]> {
  return deliverInbox(tx, {
    workspaceId,
    kind: InboxKind.enum.qa_case_assigned,
    sourceId: qaCaseId,
    actorId,
    candidateIds: assigneeIds,
  });
}

/** 받은함이 생긴 사람마다 inbox_item SSE */
export function inboxChanges(recipients: readonly string[]): Change[] {
  return recipients.map((id) => inboxItemChanged(id, SseOp.enum.created));
}

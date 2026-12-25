import { InboxKind, SseOp } from '@polaris/schema';
import { type Change, inboxItemChanged } from '@/infra/realtime/index.ts';
import {
  deliverInbox,
  InboxRepeat,
  type InboxTx,
  resolveInbox,
} from '@/modules/inbox/inbox-delivery.ts';

export interface QaAssignedNotice {
  workspaceId: string;
  qaCaseId: string;
  actorId: string;
  assigneeIds: readonly string[];
}

/** qa_case_assigned: 새로 지정한 담당자에게 보내며 지정한 사람 자신은 빠짐, 뺐다가 다시 넣으면 미해결로 되돌림 */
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
    repeat: InboxRepeat.Reopen,
  });
}

/** qa_case_completion: 완료 확인 요청, 다시 요청하면 미해결로 되돌림 */
export function notifyQaCompletion(
  tx: InboxTx,
  notice: {
    workspaceId: string;
    qaCaseId: string;
    actorId: string;
    candidateIds: readonly string[];
  },
): Promise<string[]> {
  return deliverInbox(tx, {
    workspaceId: notice.workspaceId,
    kind: InboxKind.enum.qa_case_completion,
    sourceId: notice.qaCaseId,
    actorId: notice.actorId,
    candidateIds: notice.candidateIds,
    repeat: InboxRepeat.Reopen,
  });
}

/** 확인하거나 되돌려 끝난 완료 확인 요청의 해결 */
export function resolveQaCompletion(
  tx: InboxTx,
  qaCaseId: string,
): Promise<string[]> {
  return resolveInbox(tx, InboxKind.enum.qa_case_completion, qaCaseId);
}

/** 받은함이 생긴 사람마다 inbox_item SSE */
export function inboxChanges(recipients: readonly string[]): Change[] {
  return recipients.map((id) => inboxItemChanged(id, SseOp.enum.created));
}

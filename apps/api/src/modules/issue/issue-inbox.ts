import { InboxKind, SseOp } from '@polaris/schema';
import { type Change, inboxItemChanged } from '@/infra/realtime/index.ts';
import {
  deliverInbox,
  InboxRepeat,
  type InboxTx,
} from '@/modules/inbox/inbox-delivery.ts';

export interface AssignedNotice {
  workspaceId: string;
  issueId: string;
  actorId: string;
  /** 새로 담당이 된 사람(지정한 사람 자신은 deliverInbox가 뺀다) */
  addedIds: readonly string[];
}

/**
 * issue_assigned(알림 노트 1절): 새로 담당이 된 사람에게. 같은 이슈에 다시 지정되면 기존 행을 미해결로 되돌린다.
 * 원천 쓰기와 같은 트랜잭션에서 부르고, 돌려준 받는 사람에게 커밋 뒤 SSE를 보낸다
 */
export function notifyAssigned(
  tx: InboxTx,
  { workspaceId, issueId, actorId, addedIds }: AssignedNotice,
): Promise<string[]> {
  return deliverInbox(tx, {
    workspaceId,
    kind: InboxKind.enum.issue_assigned,
    sourceId: issueId,
    actorId,
    candidateIds: addedIds,
    repeat: InboxRepeat.Reopen,
  });
}

export interface HandoffNotice {
  workspaceId: string;
  statusUpdateId: string;
  actorId: string;
  /** 인계로 넘겨받은 사람(담당 바꾸기로 고른 사람) */
  receiverIds: readonly string[];
}

/** issue_handoff: 인계로 담당을 넘겨받은 사람에게(이때 issue_assigned는 보내지 않는다) */
export function notifyHandoff(
  tx: InboxTx,
  { workspaceId, statusUpdateId, actorId, receiverIds }: HandoffNotice,
): Promise<string[]> {
  return deliverInbox(tx, {
    workspaceId,
    kind: InboxKind.enum.issue_handoff,
    sourceId: statusUpdateId,
    actorId,
    candidateIds: receiverIds,
  });
}

/** 받은함이 생긴 사람마다 inbox_item SSE */
export function inboxChanges(recipients: readonly string[]): Change[] {
  return recipients.map((id) => inboxItemChanged(id, SseOp.enum.created));
}

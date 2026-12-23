import { type ChangeNoticeEvent, InboxKind } from '@polaris/schema';
import {
  type RecipientsInput,
  resolveRecipients,
} from '@/modules/change-notice/resolve-recipients.ts';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import { deliverInbox } from '@/modules/inbox/inbox-delivery.ts';

export interface ChangeNoticeInput extends RecipientsInput {
  workspaceId: string;
  event: ChangeNoticeEvent;
  /** 태그한 버전 · 복원한 버전 */
  versionId: string;
  /** 직전 현재 버전. 없으면 null */
  fromVersionId: string | null;
  restoreReason: string | null;
}

/**
 * 기획 변경 알림(CD-20 ~ CD-22): 받는 사람마다 change_notice와 받은함 행 하나.
 * 태그 · 복원과 같은 트랜잭션에서 부른다. 돌려준 사람에게 커밋 뒤 inboxItemChanged를 보낸다
 */
export async function sendChangeNotices(
  tx: StoreTx,
  input: ChangeNoticeInput,
): Promise<string[]> {
  const { workspaceId, event, versionId, fromVersionId, restoreReason } = input;
  const recipients = await resolveRecipients(tx, input);
  const sentAt = new Date();
  const notices = await tx.changeNotice.createManyAndReturn({
    data: recipients.map(({ id, anchorIds }) => ({
      workspaceId,
      event,
      versionId,
      fromVersionId,
      restoreReason,
      recipientId: id,
      anchorIds,
      sentAt,
    })),
    select: { id: true, recipientId: true },
  });
  const delivered: string[] = [];
  for (const { id, recipientId } of notices) {
    delivered.push(
      ...(await deliverInbox(tx, {
        workspaceId,
        kind: InboxKind.enum.plan_change,
        sourceId: id,
        actorId: input.actorId,
        candidateIds: [recipientId],
      })),
    );
  }
  return delivered;
}

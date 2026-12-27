import { InboxKind, type InboxKind as InboxKindName } from '@polaris/schema';
import { inboxChanges } from '@/modules/qa-case/qa-case-inbox.ts';
import {
  deliverInbox,
  InboxRepeat,
  type InboxTx,
} from '@/modules/inbox/inbox-delivery.ts';

export { inboxChanges };

export interface QaBugNotice {
  workspaceId: string;
  bugReportId: string;
  actorId: string;
  candidateIds: readonly string[];
  kind: InboxKindName;
}

/** 버그 리포트 알림, 본인은 빠지고 같은 일은 미해결로 되돌림 */
export function notifyQaBug(
  tx: InboxTx,
  notice: QaBugNotice,
): Promise<string[]> {
  return deliverInbox(tx, {
    workspaceId: notice.workspaceId,
    kind: notice.kind,
    sourceId: notice.bugReportId,
    column: 'bugReportId',
    actorId: notice.actorId,
    candidateIds: notice.candidateIds,
    repeat: InboxRepeat.Reopen,
  });
}

export const QA_BUG_INBOX = {
  assigned: InboxKind.enum.qa_bug_assigned,
  reassigned: InboxKind.enum.qa_bug_reassigned,
  edited: InboxKind.enum.qa_bug_edited,
  needsRepro: InboxKind.enum.qa_bug_needs_repro,
  reverify: InboxKind.enum.qa_bug_reverify,
  reopened: InboxKind.enum.qa_bug_reopened,
  needsAssign: InboxKind.enum.qa_bug_needs_assign,
  onHold: InboxKind.enum.qa_bug_on_hold,
  reproSupplied: InboxKind.enum.qa_bug_repro_supplied,
  mention: InboxKind.enum.mention,
} as const;

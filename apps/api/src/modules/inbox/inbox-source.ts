import type { InboxKind } from '@polaris/schema';

/** 원천 칸(ERD E-3). 원천 테이블이 생기는 웨이브가 칸과 아래 표의 값을 더한다 */
export type InboxSourceColumn =
  | 'versionApprovalId'
  | 'commentMessageId'
  | 'issueId'
  | 'statusUpdateId'
  | 'qaCaseId'
  | 'changeNoticeId'
  | 'bugReportId';

/** kind에 맞는 원천 칸(알림 노트 5절 CHECK와 같다) */
export const INBOX_SOURCE: Readonly<Record<InboxKind, InboxSourceColumn>> = {
  version_approved: 'versionApprovalId',
  version_approval_revoked: 'versionApprovalId',
  mention: 'commentMessageId',
  issue_assigned: 'issueId',
  issue_handoff: 'statusUpdateId',
  qa_case_assigned: 'qaCaseId',
  plan_change: 'changeNoticeId',
  schedule_impact: 'changeNoticeId',
  qa_bug_assigned: 'bugReportId',
  qa_bug_needs_repro: 'bugReportId',
  qa_bug_reverify: 'bugReportId',
  qa_bug_reopened: 'bugReportId',
  qa_bug_needs_assign: 'bugReportId',
  qa_bug_on_hold: 'bugReportId',
  qa_bug_repro_supplied: 'bugReportId',
  qa_case_completion: 'qaCaseId',
  qa_case_returned: 'qaCaseId',
  qa_bug_reassigned: 'bugReportId',
  qa_bug_edited: 'bugReportId',
};

/** 메일도 보내는 kind(알림 노트 3절). 나머지는 앱 안에만 */
export const INBOX_SENDS_MAIL: Readonly<Record<InboxKind, boolean>> = {
  version_approved: false,
  version_approval_revoked: false,
  mention: false,
  issue_assigned: false,
  issue_handoff: false,
  qa_case_assigned: false,
  plan_change: true,
  schedule_impact: true,
  qa_bug_assigned: false,
  qa_bug_needs_repro: false,
  qa_bug_reverify: false,
  qa_bug_reopened: false,
  qa_bug_needs_assign: false,
  qa_bug_on_hold: false,
  qa_bug_repro_supplied: false,
  qa_case_completion: false,
  qa_case_returned: false,
  qa_bug_reassigned: false,
  qa_bug_edited: false,
};

/** 원천 칸 하나에만 id를 넣은 쓰기 입력 */
export function inboxSourceData(
  kind: InboxKind,
  sourceId: string,
  column: InboxSourceColumn = INBOX_SOURCE[kind],
): Partial<Record<InboxSourceColumn, string>> {
  return { [column]: sourceId };
}

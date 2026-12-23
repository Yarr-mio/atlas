import type { InboxKind } from '@polaris/schema';

/** 원천 칸(ERD E-3). 원천 테이블이 생기는 웨이브가 칸과 아래 표의 값을 더한다 */
export type InboxSourceColumn =
  | 'versionApprovalId'
  | 'commentMessageId'
  | 'issueId'
  | 'statusUpdateId'
  | 'qaCaseId'
  | 'bugReportId';

/** kind에 맞는 원천 칸(알림 노트 5절 CHECK와 같다) */
export const INBOX_SOURCE: Readonly<Record<InboxKind, InboxSourceColumn>> = {
  version_approved: 'versionApprovalId',
  version_approval_revoked: 'versionApprovalId',
  mention: 'commentMessageId',
  issue_assigned: 'issueId',
  issue_handoff: 'statusUpdateId',
  qa_case_assigned: 'qaCaseId',
  qa_bug_assigned: 'bugReportId',
  qa_bug_needs_repro: 'bugReportId',
  qa_bug_reverify: 'bugReportId',
  qa_bug_reopened: 'bugReportId',
  qa_bug_needs_assign: 'bugReportId',
};

/** kind의 원천 칸 하나에만 id를 넣은 쓰기 입력 */
export function inboxSourceData(
  kind: InboxKind,
  sourceId: string,
): Partial<Record<InboxSourceColumn, string>> {
  return { [INBOX_SOURCE[kind]]: sourceId };
}

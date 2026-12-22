import { ISSUE_ASSIGNEE_ME } from '@polaris/schema';

const NEW_FLAG = '1';
const NEW_TRUE = 'true';
const NEW_NUMBER = 1;

export interface IssueBoardSearch {
  new?: typeof NEW_FLAG;
}

export interface IssueListSearch {
  assignee?: typeof ISSUE_ASSIGNEE_ME;
}

/** 이슈 상세 `?entry=<타임라인 항목 id>`: 그 항목(멘션된 댓글 등)으로 스크롤해 강조한다 */
export interface IssueDetailSearch {
  entry?: string;
}

function isNewFlag(value: unknown): boolean {
  return (
    value === true ||
    value === NEW_NUMBER ||
    value === NEW_FLAG ||
    value === NEW_TRUE
  );
}

/** 보드 `?new=1`이면 새 이슈 창(H01)을 연다 */
export function parseIssueBoardSearch(
  search: Record<string, unknown>,
): IssueBoardSearch {
  return isNewFlag(search['new']) ? { new: NEW_FLAG } : {};
}

/** 목록 `?assignee=me`면 내 이슈 */
export function parseIssueListSearch(
  search: Record<string, unknown>,
): IssueListSearch {
  return search['assignee'] === ISSUE_ASSIGNEE_ME
    ? { assignee: ISSUE_ASSIGNEE_ME }
    : {};
}

export function parseIssueDetailSearch(
  search: Record<string, unknown>,
): IssueDetailSearch {
  const entry = search['entry'];
  return typeof entry === 'string' && entry !== '' ? { entry } : {};
}

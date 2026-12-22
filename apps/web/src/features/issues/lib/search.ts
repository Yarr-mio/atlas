import {
  type IssueSearch,
  parseIssueSearch,
} from '@/features/issues/filters/lib/issue-filter';

const NEW_FLAG = '1';
const NEW_TRUE = 'true';
const NEW_NUMBER = 1;

interface NewFlag {
  new?: typeof NEW_FLAG;
}

/** 보드 주소: 필터(G06) + `?new=1`이면 새 이슈 창(H01). 보드에는 정렬이 없다 */
export type IssueBoardSearch = Omit<IssueSearch, 'sort'> & NewFlag;

/** 목록 주소: 필터 + 정렬 + `?new=1`. `?assignee=me`면 내 이슈 */
export type IssueListSearch = IssueSearch & NewFlag;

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

function newFlagOf(search: Record<string, unknown>): NewFlag {
  return isNewFlag(search['new']) ? { new: NEW_FLAG } : {};
}

export function parseIssueBoardSearch(
  search: Record<string, unknown>,
): IssueBoardSearch {
  const { sort: _sort, ...filter } = parseIssueSearch(search);
  return { ...filter, ...newFlagOf(search) };
}

export function parseIssueListSearch(
  search: Record<string, unknown>,
): IssueListSearch {
  return { ...parseIssueSearch(search), ...newFlagOf(search) };
}

/** 새 이슈 창을 여는 검색 값(지금 필터는 둔다) */
export function withNewIssue<T extends object>(search: T): T & NewFlag {
  return { ...search, new: NEW_FLAG };
}

export function parseIssueDetailSearch(
  search: Record<string, unknown>,
): IssueDetailSearch {
  const entry = search['entry'];
  return typeof entry === 'string' && entry !== '' ? { entry } : {};
}

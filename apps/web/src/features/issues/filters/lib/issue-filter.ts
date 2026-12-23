import {
  ISSUE_ASSIGNEE_ME,
  ISSUE_ASSIGNEE_NONE,
  ISSUE_SORT_VALUES,
  ISSUE_STATUS_VALUES,
  type IssueSort,
  type IssueStatus,
} from '@polaris/schema';

/** 이슈 필터(G06): 비어 있는 목록은 전체. 주소의 검색 값으로 남아 새로 고침 · 공유된다 */
export interface IssueFilter {
  /** 담당(여러 명): `me`(나) · `none`(담당 없음) · 팀원 id. `me`만 고르면 "내 이슈" */
  assignees: string[];
  statuses: IssueStatus[];
  labelIds: string[];
  /** 브랜치 폴더(dev_branch) id */
  branchIds: string[];
  repositoryIds: string[];
  blockedOnly: boolean;
  staleOnly: boolean;
}

export const DEFAULT_ISSUE_FILTER: IssueFilter = {
  assignees: [],
  statuses: [],
  labelIds: [],
  branchIds: [],
  repositoryIds: [],
  blockedOnly: false,
  staleOnly: false,
};

export const DEFAULT_ISSUE_SORT: IssueSort = 'updated';

/** 주소 검색 값 이름. 기본값은 주소에 남기지 않는다 */
const KEY = {
  assignee: 'assignee',
  status: 'status',
  label: 'label',
  branch: 'branch',
  repo: 'repo',
  blocked: 'blocked',
  stale: 'stale',
  sort: 'sort',
  cursor: 'cursor',
} as const;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ON = '1';
/** 서버 쿼리(IssueListQuery): 여러 값은 쉼표, 켜기는 true */
const LIST_SEPARATOR = ',';
const QUERY_TRUE = 'true';

/** 한 명이면 글자 하나(`?assignee=me`, 이미 공유된 주소 모양), 여러 명이면 목록 */
export type AssigneeSearch = string | string[];

export interface IssueSearch {
  assignee?: AssigneeSearch;
  status?: IssueStatus[];
  label?: string[];
  branch?: string[];
  repo?: string[];
  blocked?: typeof ON;
  stale?: typeof ON;
  sort?: IssueSort;
}

function listOf(value: unknown): string[] {
  const items = Array.isArray(value) ? value : [value];
  return items.filter(
    (item): item is string => typeof item === 'string' && item !== '',
  );
}

function isOn(value: unknown): boolean {
  return value === ON || value === 1 || value === true;
}

export function isIssueStatus(value: string): value is IssueStatus {
  return ISSUE_STATUS_VALUES.some((status) => status === value);
}

function isSort(value: unknown): value is IssueSort {
  return ISSUE_SORT_VALUES.some((sort) => sort === value);
}

function isAssignee(value: string): boolean {
  return (
    value === ISSUE_ASSIGNEE_ME ||
    value === ISSUE_ASSIGNEE_NONE ||
    UUID.test(value)
  );
}

/** 주소의 담당 값 → 담당 목록(모르는 값 · 겹친 값은 버린다) */
export function assigneesOf(value: unknown): string[] {
  return [...new Set(listOf(value).filter(isAssignee))];
}

/** 담당 목록 → 주소 검색 값. 비어 있으면 주소에 남기지 않는다 */
export function assigneeSearchOf(value: unknown): {
  assignee?: AssigneeSearch;
} {
  const assignees = assigneesOf(value);
  const [first] = assignees;
  if (first === undefined) {
    return {};
  }
  return { assignee: assignees.length === 1 ? first : assignees };
}

/** 주소 → 검색 값. 모르는 값은 버린다 */
export function parseIssueSearch(search: Record<string, unknown>): IssueSearch {
  const statuses = listOf(search[KEY.status]).filter(isIssueStatus);
  const labels = listOf(search[KEY.label]);
  const branches = listOf(search[KEY.branch]);
  const repos = listOf(search[KEY.repo]);
  const sort = search[KEY.sort];
  return {
    ...assigneeSearchOf(search[KEY.assignee]),
    ...(statuses.length > 0 ? { status: statuses } : {}),
    ...(labels.length > 0 ? { label: labels } : {}),
    ...(branches.length > 0 ? { branch: branches } : {}),
    ...(repos.length > 0 ? { repo: repos } : {}),
    ...(isOn(search[KEY.blocked]) ? { blocked: ON } : {}),
    ...(isOn(search[KEY.stale]) ? { stale: ON } : {}),
    ...(isSort(sort) && sort !== DEFAULT_ISSUE_SORT ? { sort } : {}),
  };
}

export function filterOf(search: IssueSearch): IssueFilter {
  return {
    assignees: assigneesOf(search.assignee),
    statuses: search.status ?? [],
    labelIds: search.label ?? [],
    branchIds: search.branch ?? [],
    repositoryIds: search.repo ?? [],
    blockedOnly: search.blocked === ON,
    staleOnly: search.stale === ON,
  };
}

/** 담당이 나 하나뿐("내 이슈") */
export function isMyIssues({ assignees }: IssueFilter): boolean {
  return assignees.length === 1 && assignees[0] === ISSUE_ASSIGNEE_ME;
}

export function sortOf(search: IssueSearch): IssueSort {
  return search.sort ?? DEFAULT_ISSUE_SORT;
}

/** 필터 + 정렬 → 주소 검색 값(기본값은 뺀다) */
export function issueSearchOf(
  filter: IssueFilter,
  sort: IssueSort = DEFAULT_ISSUE_SORT,
): IssueSearch {
  return parseIssueSearch({
    [KEY.assignee]: filter.assignees,
    [KEY.status]: filter.statuses,
    [KEY.label]: filter.labelIds,
    [KEY.branch]: filter.branchIds,
    [KEY.repo]: filter.repositoryIds,
    [KEY.blocked]: filter.blockedOnly ? ON : undefined,
    [KEY.stale]: filter.staleOnly ? ON : undefined,
    [KEY.sort]: sort,
  });
}

/** 팝오버 아래 "조건 N개"(G06: 담당도 센다) */
export function filterConditionCount(filter: IssueFilter): number {
  return (
    filter.assignees.length +
    filter.statuses.length +
    filter.labelIds.length +
    filter.branchIds.length +
    filter.repositoryIds.length +
    Number(filter.blockedOnly) +
    Number(filter.staleOnly)
  );
}

export interface IssueQueryExtra {
  sort?: IssueSort;
  cursor?: string;
}

/**
 * 서버 요청의 쿼리 문자열(목록 · 보드 공통, IssueListQuery 모양).
 * assignee · status · label · branch · repo는 쉼표로 여러 개, blocked · stale은 true
 */
export function issueQuery(
  filter: IssueFilter,
  { sort, cursor }: IssueQueryExtra = {},
): string {
  const params = new URLSearchParams();
  const list = (key: string, values: readonly string[]) => {
    if (values.length > 0) {
      params.set(key, values.join(LIST_SEPARATOR));
    }
  };
  list(KEY.assignee, filter.assignees);
  list(KEY.status, filter.statuses);
  list(KEY.label, filter.labelIds);
  list(KEY.branch, filter.branchIds);
  list(KEY.repo, filter.repositoryIds);
  if (filter.blockedOnly) {
    params.set(KEY.blocked, QUERY_TRUE);
  }
  if (filter.staleOnly) {
    params.set(KEY.stale, QUERY_TRUE);
  }
  if (sort) {
    params.set(KEY.sort, sort);
  }
  if (cursor) {
    params.set(KEY.cursor, cursor);
  }
  return params.toString();
}

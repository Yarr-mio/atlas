import {
  ISSUE_ASSIGNEE_ME,
  ISSUE_SORT_VALUES,
  ISSUE_STATUS_VALUES,
  type IssueSort,
  type IssueStatus,
} from '@polaris/schema';

/** 이슈 필터(G06): 비어 있는 목록은 전체. 주소의 검색 값으로 남아 새로 고침 · 공유된다 */
export interface IssueFilter {
  /** 담당 = 나("내 이슈") */
  mine: boolean;
  statuses: IssueStatus[];
  labelIds: string[];
  /** 브랜치 폴더(dev_branch) id */
  branchIds: string[];
  repositoryIds: string[];
  blockedOnly: boolean;
  staleOnly: boolean;
}

export const DEFAULT_ISSUE_FILTER: IssueFilter = {
  mine: false,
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
const ME = ISSUE_ASSIGNEE_ME;
const ON = '1';
/** 서버 쿼리(IssueListQuery): 여러 값은 쉼표, 켜기는 true */
const LIST_SEPARATOR = ',';
const QUERY_TRUE = 'true';

export interface IssueSearch {
  assignee?: typeof ME;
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

function isStatus(value: string): value is IssueStatus {
  return ISSUE_STATUS_VALUES.some((status) => status === value);
}

function isSort(value: unknown): value is IssueSort {
  return ISSUE_SORT_VALUES.some((sort) => sort === value);
}

/** 주소 → 검색 값. 모르는 값은 버린다 */
export function parseIssueSearch(search: Record<string, unknown>): IssueSearch {
  const statuses = listOf(search[KEY.status]).filter(isStatus);
  const labels = listOf(search[KEY.label]);
  const branches = listOf(search[KEY.branch]);
  const repos = listOf(search[KEY.repo]);
  const sort = search[KEY.sort];
  return {
    ...(search[KEY.assignee] === ME ? { assignee: ME } : {}),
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
    mine: search.assignee === ME,
    statuses: search.status ?? [],
    labelIds: search.label ?? [],
    branchIds: search.branch ?? [],
    repositoryIds: search.repo ?? [],
    blockedOnly: search.blocked === ON,
    staleOnly: search.stale === ON,
  };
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
    [KEY.assignee]: filter.mine ? ME : undefined,
    [KEY.status]: filter.statuses,
    [KEY.label]: filter.labelIds,
    [KEY.branch]: filter.branchIds,
    [KEY.repo]: filter.repositoryIds,
    [KEY.blocked]: filter.blockedOnly ? ON : undefined,
    [KEY.stale]: filter.staleOnly ? ON : undefined,
    [KEY.sort]: sort,
  });
}

/** 팝오버 아래 "조건 N개"(담당은 머리의 따로 있는 칸이라 세지 않는다) */
export function filterConditionCount(filter: IssueFilter): number {
  return (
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
 * status · label · branch · repo는 쉼표로 여러 개, blocked · stale은 true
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
  if (filter.mine) {
    params.set(KEY.assignee, ME);
  }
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

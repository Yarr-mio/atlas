import {
  assigneeSearchOf,
  type AssigneeSearch,
  assigneesOf,
} from '@/features/issues/filters/lib/issue-filter';

/** 팀 현황 정렬(E03): 최근 기록이 기본 */
export const TEAM_SORT = { recent: 'recent', name: 'name' } as const;
export type TeamSort = (typeof TEAM_SORT)[keyof typeof TEAM_SORT];

/** 팀 현황에서 고른 담당 · 정렬 */
export interface TeamView {
  assignees: string[];
  sort: TeamSort;
}

/** 팀 현황 주소: 담당은 보드 · 목록과 같은 값, 정렬은 기본값이 아닐 때만 남는다 */
export interface IssueTeamSearch {
  assignee?: AssigneeSearch;
  sort?: typeof TEAM_SORT.name;
}

export function parseIssueTeamSearch(
  search: Record<string, unknown>,
): IssueTeamSearch {
  return {
    ...assigneeSearchOf(search['assignee']),
    ...(search['sort'] === TEAM_SORT.name ? { sort: TEAM_SORT.name } : {}),
  };
}

export function teamViewOf(search: IssueTeamSearch): TeamView {
  return {
    assignees: assigneesOf(search.assignee),
    sort: search.sort ?? TEAM_SORT.recent,
  };
}

export function issueTeamSearchOf(view: TeamView): IssueTeamSearch {
  return parseIssueTeamSearch({ assignee: view.assignees, sort: view.sort });
}

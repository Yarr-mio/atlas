import { ISSUE_ASSIGNEE_ME } from '@polaris/schema';
import type { LinkProps } from '@tanstack/react-router';
import type {
  IssueBoardSearch,
  IssueListSearch,
} from '@/features/issues/lib/search';
import type { IssueTeamSearch } from '@/features/issues/team/lib/team-search';

export interface IssuesParams {
  ws: string;
  projectKey: string;
}

/** 이슈 하나(API 주소는 번호) */
export interface IssueTarget extends IssuesParams {
  number: number;
}

/** 보드(E01) `/w/:ws/p/:key/issues`. 새 이슈 창은 `?new=1` */
export function issueBoardLink(params: IssuesParams, openNew = false) {
  return {
    to: '/w/$ws/p/$projectKey/issues',
    params,
    search: openNew ? { new: '1' as const } : {},
  } satisfies LinkProps;
}

/** 목록. 내 이슈는 `?assignee=me` */
export function issueListLink(params: IssuesParams, mine = false) {
  return {
    to: '/w/$ws/p/$projectKey/issues/list',
    params,
    search: mine ? { assignee: ISSUE_ASSIGNEE_ME } : {},
  } satisfies LinkProps;
}

/** 팀 현황(E03). 담당 · 정렬은 검색 값 */
export function issueTeamLink(
  params: IssuesParams,
  search: IssueTeamSearch = {},
) {
  return {
    to: '/w/$ws/p/$projectKey/issues/team',
    params,
    search,
  } satisfies LinkProps;
}

/** 이슈 하나 `/w/:ws/p/:key/issues/ATLAS-21`. entry를 주면 그 타임라인 항목(댓글)으로 스크롤 */
export function issueLink(
  params: IssuesParams,
  issueKey: string,
  entry?: string,
) {
  return {
    to: '/w/$ws/p/$projectKey/issues/$issueKey',
    params: { ws: params.ws, projectKey: params.projectKey, issueKey },
    search: entry === undefined ? {} : { entry },
  } satisfies LinkProps;
}

/** 보드를 이 검색 값(필터 · 새 이슈 창)으로 */
export function issueBoardSearchLink(
  params: IssuesParams,
  search: IssueBoardSearch,
) {
  return {
    to: '/w/$ws/p/$projectKey/issues',
    params,
    search,
  } satisfies LinkProps;
}

/** 목록을 이 검색 값(필터 · 정렬 · 새 이슈 창)으로 */
export function issueListSearchLink(
  params: IssuesParams,
  search: IssueListSearch,
) {
  return {
    to: '/w/$ws/p/$projectKey/issues/list',
    params,
    search,
  } satisfies LinkProps;
}

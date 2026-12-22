/**
 * 임시 계약(#301 "함께 쓰는 계약"): W13-01(#300)이 packages/schema에 같은 이름의 Zod 스키마로 만든다.
 * #300이 머지되면 이 파일을 지우고 @polaris/schema에서 가져온다. 그 전에는 응답을 검증하지 않는다
 */
export const ISSUE_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'done',
  'canceled',
] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const ISSUE_SORTS = ['updated', 'created', 'priority', 'key'] as const;
export type IssueSort = (typeof ISSUE_SORTS)[number];

export type IssuePriority = 'none' | 'low' | 'medium' | 'high' | 'urgent';

export interface IssuePerson {
  userId: string;
  name: string;
}

export interface IssueLabel {
  id: string;
  name: string;
}

export interface IssueSummary {
  id: string;
  number: number;
  key: string;
  title: string;
  status: IssueStatus;
  blocked: boolean;
  blockedReason: string | null;
  priority: IssuePriority;
  rank: string;
  version: number;
  parent: { key: string; title: string } | null;
  assignees: IssuePerson[];
  labels: IssueLabel[];
  claim: {
    userId: string;
    name: string;
    viaGrantId: string | null;
    expiresAt: string;
  } | null;
  stale: boolean;
  lastUpdate: {
    kind: string;
    summary: string;
    createdAt: string;
    actor: IssuePerson;
  } | null;
  updatedAt: string;
}

export interface IssueBoard {
  columns: { status: IssueStatus; items: IssueSummary[] }[];
}

export interface IssueList {
  items: IssueSummary[];
  nextCursor: string | null;
}

/** 옮기기: 새 상태 + 놓은 자리의 앞(위) · 뒤(아래) 이슈 id. 서버가 rank를 정한다 */
export interface MoveIssueInput {
  status: IssueStatus;
  afterId: string | null;
  beforeId: string | null;
}

export interface IssueLabelList {
  items: IssueLabel[];
}

/** 임시: 검증 없이 그대로 넘긴다(apiRequest가 받는 모양) */
function unchecked<T>(): { parse: (value: unknown) => T } {
  return { parse: (value) => value as T };
}

export const IssueBoardParser = unchecked<IssueBoard>();
export const IssueListParser = unchecked<IssueList>();
export const IssueSummaryParser = unchecked<IssueSummary>();
export const IssueLabelListParser = unchecked<IssueLabelList>();

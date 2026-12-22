/**
 * 임시 계약: W13-01(PR #307)의 packages/schema/src/issue.ts와 같은 모양 · 이름.
 * #307이 머지되면 이 파일을 지우고 @polaris/schema에서 가져온다. 그 전에는 응답을 검증하지 않는다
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

export const ISSUE_SORTS = [
  'updated',
  'created',
  'priority',
  'number',
] as const;
export type IssueSort = (typeof ISSUE_SORTS)[number];

export type IssuePriority = 'urgent' | 'high' | 'medium' | 'low';

export const ISSUE_ASSIGNEE_ME = 'me';

export interface IssuePerson {
  userId: string;
  name: string;
}

export interface Label {
  id: string;
  name: string;
  color: 'neutral' | 'info' | 'review' | 'success' | 'warning' | 'danger';
}

export interface IssueRef {
  number: number;
  key: string;
  title: string;
}

export interface IssueClaim {
  user: IssuePerson;
  viaGrantId: string | null;
  expiresAt: string;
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
  parent: IssueRef | null;
  assignees: IssuePerson[];
  labels: Label[];
  claim: IssueClaim | null;
  stale: boolean;
  lastUpdate: {
    kind: string;
    summary: string;
    createdAt: string;
    actor: IssuePerson | null;
  } | null;
  statusChangedAt: string;
  updatedAt: string;
}

/** 6열 고정 순서(rank 순). 화면은 canceled 열을 그리지 않는다(E01) */
export interface IssueBoard {
  columns: { status: IssueStatus; issues: IssueSummary[] }[];
}

export interface IssueList {
  items: IssueSummary[];
  nextCursor: string | null;
}

/** 옮기기: after = 위에 오는 카드 번호, before = 아래에 오는 카드 번호. 둘 다 null이면 열 맨 아래 */
export interface MoveIssueInput {
  status: IssueStatus;
  afterNumber: number | null;
  beforeNumber: number | null;
}

export interface LabelList {
  items: Label[];
}

/** 점유 만료(isClaimExpired와 같은 판정) */
export function isClaimExpired(claim: IssueClaim, now: Date): boolean {
  return new Date(claim.expiresAt).getTime() <= now.getTime();
}

/** 임시: 검증 없이 그대로 넘긴다(apiRequest가 받는 모양) */
function unchecked<T>(): { parse: (value: unknown) => T } {
  return { parse: (value) => value as T };
}

export const IssueBoardParser = unchecked<IssueBoard>();
export const IssueListParser = unchecked<IssueList>();
export const IssueDetailParser = unchecked<IssueSummary>();
export const LabelListParser = unchecked<LabelList>();

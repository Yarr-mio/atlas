import { z } from 'zod';
import { IssuePerson, IssueStatus, IssueSummary } from './issue.ts';

/** 팀 현황에 보이는 상태: 진행 중 · 리뷰 중(I-7) */
export const TEAM_STATUS_STATUSES = [
  IssueStatus.enum.in_progress,
  IssueStatus.enum.in_review,
] as const;

/** 이슈에 연결된 GitHub PR(I-8 1단계 URL 연결). 번호를 읽지 못한 주소는 null */
export const TeamStatusPullRequest = z.object({
  url: z.string(),
  number: z.number().int().positive().nullable(),
});
export type TeamStatusPullRequest = z.infer<typeof TeamStatusPullRequest>;

/** 팀 현황 한 줄: 이슈 요약 + 마지막 기록이 에이전트 경유인지 · 연결된 PR */
export const TeamStatusIssue = IssueSummary.extend({
  /** 마지막 진행 기록을 에이전트가 MCP로 남겼다(W14 grant. 지금은 자리만) */
  lastUpdateViaAgent: z.boolean(),
  pullRequests: z.array(TeamStatusPullRequest),
});
export type TeamStatusIssue = z.infer<typeof TeamStatusIssue>;

/** 팀원 한 사람과 그 사람이 담당한 진행 중 이슈(없으면 빈 배열) */
export const TeamStatusMember = z.object({
  user: IssuePerson,
  issues: z.array(TeamStatusIssue),
});
export type TeamStatusMember = z.infer<typeof TeamStatusMember>;

/**
 * 팀 현황(E03 · I-7 · MCP `get_team_status`): 팀원마다 진행 중 이슈.
 * 담당이 여러 명이면 각 사람 줄에, 담당이 없으면 unassigned에 둔다
 */
export const TeamStatus = z.object({
  members: z.array(TeamStatusMember),
  unassigned: z.array(TeamStatusIssue),
});
export type TeamStatus = z.infer<typeof TeamStatus>;

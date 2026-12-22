import {
  isClaimExpired,
  type IssueSummary,
} from '@/features/issues/board/contract';
import { relativeTimeLabel } from '@/shared/time';

export const NO_ASSIGNEE = '담당 없음';
export const NO_VALUE = '—';

/** 카드 · 목록의 "최근 기록" 칸: 막힘이면 사유, 아니면 마지막 기록 요약 또는 그 시각 */
export function issueNote(issue: IssueSummary, now: Date): string {
  if (issue.blocked && issue.blockedReason) {
    return issue.blockedReason;
  }
  const update = issue.lastUpdate;
  if (update) {
    return update.summary || relativeTimeLabel(update.createdAt, now);
  }
  return relativeTimeLabel(issue.updatedAt, now);
}

export const CLAIM_KIND = {
  none: 'none',
  expired: 'expired',
  agent: 'agent',
  person: 'person',
} as const;

export type ClaimView =
  | { kind: typeof CLAIM_KIND.none }
  | { kind: typeof CLAIM_KIND.expired }
  | { kind: typeof CLAIM_KIND.agent; name: string }
  | { kind: typeof CLAIM_KIND.person; name: string };

/** 점유(작업 중) 표시: 만료면 "점유 만료", 에이전트 경유면 via 알약, 사람이면 이름 */
export function claimView(issue: IssueSummary, now: Date): ClaimView {
  const { claim } = issue;
  if (!claim) {
    return { kind: CLAIM_KIND.none };
  }
  if (isClaimExpired(claim, now)) {
    return { kind: CLAIM_KIND.expired };
  }
  return claim.viaGrantId
    ? { kind: CLAIM_KIND.agent, name: claim.user.name }
    : { kind: CLAIM_KIND.person, name: claim.user.name };
}

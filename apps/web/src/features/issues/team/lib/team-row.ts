import {
  IssueStatus,
  isClaimExpired,
  StatusUpdateKind,
  type TeamStatusIssue,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export const STALE = '멈춤';
const CLAIM_EXPIRED = '점유 만료';
const NO_HANDOFF = '인계 없음';
const STALE_SEPARATOR = ' · ';

/** 팀 현황 상태 칩 색: 진행 중 · 리뷰 중 */
export function statusTone(status: TeamStatusIssue['status']): BadgeTone {
  return status === IssueStatus.enum.in_review ? 'review' : 'info';
}

/**
 * 멈춘 이슈의 경고 문구(E03 "멈춤 · 점유 만료 · 인계 없음"). 멈추지 않았으면 null.
 * "인계 없음"은 점유가 끝났는데 인계 기록이 없을 때만 붙인다(I-4). 점유한 적 없는 이슈는 "멈춤"뿐이다
 */
export function staleNotice(issue: TeamStatusIssue, now: Date): string | null {
  if (!issue.stale) {
    return null;
  }
  const parts = [STALE];
  if (isClaimExpired(issue.claim, now)) {
    parts.push(CLAIM_EXPIRED);
    if (issue.lastUpdate?.kind !== StatusUpdateKind.enum.handoff) {
      parts.push(NO_HANDOFF);
    }
  }
  return parts.join(STALE_SEPARATOR);
}

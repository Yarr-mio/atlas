import { Bot } from 'lucide-react';
import type { IssueSummary } from '@/features/issues/board/contract';
import { CLAIM_KIND, claimView } from '@/features/issues/lib/summary';
import { Badge } from '@/ui';

/** 예외 상태만 배지로(E01 주석): blocked · 멈춤 · 작업 중(점유) · 점유 만료. 나머지는 열이 상태를 말한다 */
export function IssueBadges({
  issue,
  now,
}: {
  issue: IssueSummary;
  now: Date;
}) {
  const claim = claimView(issue, now);
  return (
    <>
      {issue.blocked && (
        <Badge tone="danger" dot>
          blocked
        </Badge>
      )}
      {issue.stale && (
        <Badge tone="warning" dot>
          멈춤
        </Badge>
      )}
      {claim.kind === CLAIM_KIND.expired && (
        <Badge tone="warning" dot>
          점유 만료
        </Badge>
      )}
      {claim.kind !== CLAIM_KIND.none && claim.kind !== CLAIM_KIND.expired && (
        <Badge tone="info" title={`${claim.name} 작업 중`}>
          {claim.kind === CLAIM_KIND.agent && (
            <Bot aria-hidden className="size-3" />
          )}
          작업 중
        </Badge>
      )}
    </>
  );
}

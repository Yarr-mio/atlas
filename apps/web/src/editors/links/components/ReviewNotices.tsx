import { FollowLink } from '@/editors/links/components/FollowLink';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import {
  useAcknowledgeReview,
  useCsvReviews,
} from '@/editors/links/hooks/use-link-reviews';
import { ANCHOR_KIND_LABEL, targetName } from '@/editors/links/lib/link-labels';
import { Badge, Button } from '@/ui';

const CHANGED = '바뀜';
const CSV_OVERWRITTEN = 'CSV 가져오기로 덮어썼습니다';

export interface ReviewNoticesProps {
  scope: LinkScope;
  source: string;
}

/**
 * 연결된 정책 행이 CSV로 덮어써졌다는 "바뀜" 배지(TR-7 ② · POL-10). 연결 방향과 상관없이 FR · 화면 쪽에 뜨고
 * `확인함`으로 지운다. 배지가 없으면 그리지 않는다
 */
export function ReviewNotices({ scope, source }: ReviewNoticesProps) {
  const reviews = useCsvReviews(scope, source);
  const { acknowledge, pending } = useAcknowledgeReview(scope);
  if (reviews.length === 0) {
    return null;
  }
  return (
    <ul aria-label="바뀐 연결" className="border-b border-border-subtle">
      {reviews.map((review) => {
        const name = targetName(review.changed);
        return (
          <li
            key={review.linkIds[0]}
            className="flex items-start gap-3 px-4 py-3"
          >
            <Badge tone="warning">{CHANGED}</Badge>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <FollowLink
                destination={review.changed}
                className="text-body-sm text-text hover:underline"
              >
                {`${ANCHOR_KIND_LABEL[review.changed.kind]} ${name}`}
              </FollowLink>
              <p className="text-caption text-text-tertiary">
                {CSV_OVERWRITTEN}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={pending === review.linkIds[0]}
              aria-label={`${name} 바뀜 확인함`}
              onClick={() => acknowledge(review)}
            >
              확인함
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

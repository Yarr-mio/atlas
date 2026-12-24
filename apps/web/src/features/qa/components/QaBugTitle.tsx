import { QA_BUG_URGENT_LABEL, type QaBugReport } from '@polaris/schema';
import { TriangleAlert } from 'lucide-react';
import { Badge, cx } from '@/ui';

/** 목록의 리포트 제목, 긴급이면 경고 아이콘과 빨간 글자 */
export function QaBugTitle({
  item,
  className,
}: {
  item: Pick<QaBugReport, 'title' | 'urgent'>;
  className?: string;
}) {
  if (!item.urgent) {
    return (
      <span className={cx('truncate text-body-sm text-text', className)}>
        {item.title}
      </span>
    );
  }
  return (
    <span
      className={cx(
        'flex items-center gap-1 text-body-sm text-text-danger',
        className,
      )}
    >
      <TriangleAlert aria-hidden className="size-4 shrink-0" />
      <span className="truncate">{`${QA_BUG_URGENT_LABEL}: ${item.title}`}</span>
    </span>
  );
}

/** 상세 제목 옆 긴급 표시 */
export function QaBugUrgentBadge() {
  return (
    <Badge tone="danger">
      <TriangleAlert aria-hidden className="size-3" />
      {QA_BUG_URGENT_LABEL}
    </Badge>
  );
}

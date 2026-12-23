import { versionName } from '@polaris/schema';
import type { VersionNoticeSummary } from '@/features/versions/lib/change-notice-contract';
import {
  noticeSummaryText,
  noticeSummaryTone,
} from '@/features/versions/lib/notice-display';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 버전 행의 확인 n/m 배지(CD-24). 누르면 받은 사람과 응답을 펼친다 */
export function NoticeSummaryButton({
  label,
  summary,
  expanded,
  onToggle,
}: {
  /** 버전 번호 */
  label: string;
  summary: VersionNoticeSummary;
  expanded: boolean;
  onToggle: () => void;
}) {
  const text = noticeSummaryText(summary);
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-label={`${versionName(label)} ${text}`}
      onClick={onToggle}
      className={cx('flex rounded-full', FOCUS_RING)}
    >
      <Badge tone={noticeSummaryTone(summary)} dot>
        {text}
      </Badge>
    </button>
  );
}

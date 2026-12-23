import type { ImportIssue } from '@/editors/erd/exchange/lib/import-issue';
import { formatCount } from '@/shared/number-format';
import { cx } from '@/ui';

/** 한 번에 그리는 최대 줄 수. 넘는 수는 글자로 알린다 */
const SHOWN_MAX = 100;

export interface ImportIssuesProps {
  title: string;
  issues: readonly ImportIssue[];
  danger?: boolean;
}

/** 가져오지 못했거나 건너뛴 곳을 줄 번호와 함께 보인다. 없으면 그리지 않는다 */
export function ImportIssues({
  title,
  issues,
  danger = false,
}: ImportIssuesProps) {
  if (issues.length === 0) {
    return null;
  }
  const hidden = issues.length - SHOWN_MAX;
  return (
    <section aria-label={title} className="flex flex-col gap-1">
      <h3
        className={cx(
          'text-body-sm font-medium',
          danger ? 'text-text-danger' : 'text-text-secondary',
        )}
      >
        {title} {formatCount(issues.length)}
      </h3>
      <ul className="max-h-36 overflow-auto rounded-control border border-border-subtle px-3 py-2 text-body-sm">
        {issues.slice(0, SHOWN_MAX).map(({ line, message }, index) => (
          <li key={index} className="flex gap-2">
            <span className="shrink-0 text-text-tertiary">
              {formatCount(line)}번째 줄
            </span>
            <span className="min-w-0 break-all">{message}</span>
          </li>
        ))}
        {hidden > 0 && (
          <li className="text-text-tertiary">
            그 밖에 {formatCount(hidden)}곳이 더 있습니다
          </li>
        )}
      </ul>
    </section>
  );
}

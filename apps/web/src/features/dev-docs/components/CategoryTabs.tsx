import {
  DEV_DOC_CATEGORIES,
  DEV_DOC_CATEGORY_LABEL,
  type DevDocCategory,
} from '@polaris/schema';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const LABEL = '카테고리';

/** D03 카테고리 세그먼트: 고른 것만 흰 바탕 */
export function CategoryTabs({
  value,
  onChange,
}: {
  value: DevDocCategory;
  onChange: (category: DevDocCategory) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm font-medium text-text">{LABEL}</span>
      <div
        role="radiogroup"
        aria-label={LABEL}
        className="flex gap-0.5 rounded-control bg-surface-muted p-0.5"
      >
        {DEV_DOC_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            role="radio"
            aria-checked={category === value}
            onClick={() => onChange(category)}
            className={cx(
              FOCUS_RING,
              'h-7 flex-1 rounded-control px-2 text-body-sm',
              category === value
                ? 'bg-surface font-medium text-text shadow-card'
                : 'text-text-secondary hover:text-text',
            )}
          >
            {DEV_DOC_CATEGORY_LABEL[category]}
          </button>
        ))}
      </div>
    </div>
  );
}

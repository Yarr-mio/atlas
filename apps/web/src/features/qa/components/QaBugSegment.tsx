import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface QaBugSegmentProps<T extends string> {
  label: string;
  value: T | '';
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}

const ITEM_CLASS =
  'inline-flex h-8 min-w-0 flex-1 items-center justify-center rounded-control px-2.5 text-body-sm font-medium whitespace-nowrap';

/** 종류와 재현 빈도 고르기, 회색 트랙과 흰 선택 칸 */
export function QaBugSegment<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: QaBugSegmentProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'flex h-9 rounded-control bg-surface-muted p-0.5',
        className,
      )}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            className={cx(
              ITEM_CLASS,
              FOCUS_RING,
              selected
                ? 'bg-surface text-text shadow-card'
                : 'bg-transparent text-text-secondary hover:bg-surface-hover',
            )}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

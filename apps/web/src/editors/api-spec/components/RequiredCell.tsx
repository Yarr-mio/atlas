import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface RequiredCellProps {
  name: string;
  required: boolean;
  onChange: (required: boolean) => void;
}

/** 필수 여부(D12): 필수면 `예`, 아니면 빈칸. 누르면 바뀐다 */
export function RequiredCell({ name, required, onChange }: RequiredCellProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={required}
      aria-label={`${name} 필수`}
      onClick={() => onChange(!required)}
      className={cx(
        '-mx-1 h-5 min-w-8 rounded-sm px-1 text-left hover:bg-surface-hover',
        FOCUS_RING,
        !required &&
          'text-transparent group-focus-within:text-text-placeholder group-hover:text-text-placeholder',
      )}
    >
      {required ? '예' : '–'}
    </button>
  );
}

import { ChevronDown } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { cx } from '@/ui/cx';
import { FOCUS_RING } from '@/ui/focus';

export type PickerSize = 'md' | 'sm';

const SIZE_CLASS: Record<PickerSize, { box: string; icon: string }> = {
  md: { box: 'h-9 px-3 text-body', icon: 'size-4' },
  sm: { box: 'h-7 pr-2 pl-2.5 text-body-sm', icon: 'size-3.5' },
};

export interface PickerTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: PickerSize;
  /** 아직 고르지 않음(흐린 글자) */
  empty?: boolean;
}

/** 값 + ⌄ 칸(디자인 시스템 Select 모양). Select와, 팝오버에서 여러 개를 고르는 칸이 같이 쓴다 */
export function PickerTrigger({
  size = 'md',
  empty = false,
  className,
  children,
  ...button
}: PickerTriggerProps) {
  return (
    <button
      type="button"
      {...button}
      className={cx(
        'inline-flex items-center gap-2.5 rounded-control border border-border bg-surface text-left text-text aria-expanded:border-border-focus aria-expanded:shadow-focus disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-disabled',
        FOCUS_RING,
        SIZE_CLASS[size].box,
        className,
      )}
    >
      <span
        className={cx(
          'min-w-0 flex-1 truncate',
          empty ? 'text-text-tertiary' : undefined,
        )}
      >
        {children}
      </span>
      <ChevronDown
        aria-hidden
        className={cx('shrink-0 text-icon', SIZE_CLASS[size].icon)}
      />
    </button>
  );
}

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { FOCUS_RING } from '@/ui/focus';

export type IconButtonVariant = 'secondary' | 'ghost' | 'inverse';
export type IconButtonSize = 'sm' | 'md';

const VARIANT_CLASS: Record<IconButtonVariant, string> = {
  secondary:
    'border border-border bg-surface text-icon hover:bg-surface-hover disabled:text-text-disabled',
  ghost:
    'text-icon hover:bg-surface-hover aria-pressed:bg-accent-subtle aria-pressed:text-icon-accent disabled:text-text-disabled',
  /** 어두운 바탕(surface-inverse) 위 */
  inverse:
    'text-icon-inverse hover:bg-surface-inverse-hover disabled:text-icon-inverse-disabled',
};

const SIZE_CLASS: Record<IconButtonSize, string> = {
  sm: 'size-7 [&_svg]:size-4',
  md: 'size-9 [&_svg]:size-5',
};

export interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  label: string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  selected?: boolean;
}

export function IconButton({
  label,
  icon,
  variant = 'secondary',
  size = 'md',
  selected,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={selected}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-control disabled:cursor-not-allowed',
        FOCUS_RING,
        VARIANT_CLASS[variant],
        SIZE_CLASS[size],
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
}

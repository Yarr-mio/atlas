import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { FOCUS_RING } from '@/ui/focus';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-text-inverse hover:bg-accent-hover active:bg-accent-pressed disabled:bg-surface-muted',
  secondary:
    'border border-border bg-surface text-text hover:bg-surface-hover disabled:border-transparent disabled:bg-surface-muted',
  ghost: 'text-text-secondary hover:bg-surface-hover disabled:bg-transparent',
  danger:
    'bg-danger text-text-inverse hover:bg-danger-hover disabled:bg-surface-muted',
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: 'h-7 gap-1 px-2.5 text-body-sm',
  md: 'h-9 gap-1.5 px-3.5 text-body',
  lg: 'h-11 gap-2 px-4 text-body',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  leadingIcon,
  trailingIcon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:text-text-disabled [&_svg]:size-4',
        FOCUS_RING,
        VARIANT_CLASS[variant],
        SIZE_CLASS[size],
        className,
      )}
      {...rest}
    >
      {leadingIcon}
      {children}
      {trailingIcon}
    </button>
  );
}

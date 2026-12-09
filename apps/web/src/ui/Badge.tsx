import type { HTMLAttributes } from 'react';
import { cx } from '@/ui/cx';

export type BadgeTone =
  'neutral' | 'info' | 'review' | 'success' | 'warning' | 'danger' | 'outline';

const TONE_CLASS: Record<BadgeTone, { body: string; dot: string }> = {
  neutral: {
    body: 'bg-status-neutral-bg text-status-neutral-fg',
    dot: 'bg-status-neutral-dot',
  },
  info: {
    body: 'bg-status-info-bg text-status-info-fg',
    dot: 'bg-status-info-dot',
  },
  review: {
    body: 'bg-status-review-bg text-status-review-fg',
    dot: 'bg-status-review-dot',
  },
  success: {
    body: 'bg-status-success-bg text-status-success-fg',
    dot: 'bg-status-success-dot',
  },
  warning: {
    body: 'bg-status-warning-bg text-status-warning-fg',
    dot: 'bg-status-warning-dot',
  },
  danger: {
    body: 'bg-status-danger-bg text-status-danger-fg',
    dot: 'bg-status-danger-dot',
  },
  outline: {
    body: 'bg-surface text-text-secondary inset-ring inset-ring-border',
    dot: 'bg-status-neutral-dot',
  },
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({
  tone = 'neutral',
  dot = false,
  className,
  children,
  ...rest
}: BadgeProps) {
  const toneClass = TONE_CLASS[tone];
  return (
    <span
      className={cx(
        'inline-flex h-5 items-center gap-1 rounded-full px-1.5 text-caption font-medium whitespace-nowrap',
        toneClass.body,
        className,
      )}
      {...rest}
    >
      {dot && (
        <span
          aria-hidden
          data-testid="badge-dot"
          className={cx('size-1.5 rounded-full', toneClass.dot)}
        />
      )}
      {children}
    </span>
  );
}

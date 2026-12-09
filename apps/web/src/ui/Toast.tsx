import { CircleCheck, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { FOCUS_RING } from '@/ui/focus';

export type ToastTone = 'default' | 'danger';

const TONE: Record<
  ToastTone,
  { role: 'status' | 'alert'; icon: ReactNode; iconClass: string }
> = {
  default: {
    role: 'status',
    icon: <CircleCheck aria-hidden />,
    iconClass: 'text-status-success-dot',
  },
  danger: {
    role: 'alert',
    icon: <TriangleAlert aria-hidden />,
    iconClass: 'text-status-danger-dot',
  },
};

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastProps {
  tone?: ToastTone;
  action?: ToastAction;
  className?: string;
  children: ReactNode;
}

export function Toast({
  tone = 'default',
  action,
  className,
  children,
}: ToastProps) {
  const toneConfig = TONE[tone];
  return (
    <div
      role={toneConfig.role}
      className={cx(
        'inline-flex h-11 items-center gap-2.5 rounded-control bg-surface-inverse px-4 text-body text-text-inverse shadow-popover',
        className,
      )}
    >
      <span className={cx('flex [&_svg]:size-4', toneConfig.iconClass)}>
        {toneConfig.icon}
      </span>
      <span>{children}</span>
      {action && (
        <button
          type="button"
          onClick={action.onAction}
          className={cx(
            'ml-2 rounded-sm font-medium text-accent-subtle-hover hover:underline',
            FOCUS_RING,
          )}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

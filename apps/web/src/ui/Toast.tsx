import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { FOCUS_RING_INVERSE } from '@/ui/focus';

export type ToastTone = 'default' | 'info' | 'danger';

const TONE: Record<
  ToastTone,
  { role: 'status' | 'alert'; icon: ReactNode; iconClass: string }
> = {
  default: {
    role: 'status',
    icon: <CircleCheck aria-hidden />,
    iconClass: 'text-status-success-dot',
  },
  info: {
    role: 'status',
    icon: <Info aria-hidden />,
    iconClass: 'text-status-info-dot',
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
  /** 있으면 닫기 버튼을 둔다(저절로 닫히지 않는 토스트, C19) */
  onDismiss?: () => void;
  className?: string;
  children: ReactNode;
}

export function Toast({
  tone = 'default',
  action,
  onDismiss,
  className,
  children,
}: ToastProps) {
  const toneConfig = TONE[tone];
  return (
    <div
      role={toneConfig.role}
      className={cx(
        'inline-flex min-h-11 items-center gap-3 rounded-control bg-surface-inverse px-4 py-2 text-body-sm text-text-inverse shadow-popover',
        className,
      )}
    >
      <span
        className={cx('flex shrink-0 [&_svg]:size-4', toneConfig.iconClass)}
      >
        {toneConfig.icon}
      </span>
      <span>{children}</span>
      {action && (
        <button
          type="button"
          onClick={action.onAction}
          className={cx(
            'shrink-0 rounded-sm font-medium text-text-accent-inverse hover:underline',
            FOCUS_RING_INVERSE,
          )}
        >
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          aria-label="닫기"
          onClick={onDismiss}
          className={cx(
            'flex shrink-0 rounded-sm text-icon-inverse [&_svg]:size-4',
            FOCUS_RING_INVERSE,
          )}
        >
          <X aria-hidden />
        </button>
      )}
    </div>
  );
}

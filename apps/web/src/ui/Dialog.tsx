import { X } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { FOCUS_RING } from '@/ui/focus';
import { useModalDialog } from '@/ui/useModalDialog';

export type DialogSize = 'small' | 'default' | 'medium' | 'wide' | 'large';

const SIZE_CLASS: Record<DialogSize, string> = {
  small: 'w-[min(440px,calc(100vw-32px))]',
  default: 'w-[min(480px,calc(100vw-32px))]',
  medium: 'w-[min(560px,calc(100vw-32px))]',
  wide: 'w-[min(720px,calc(100vw-32px))]',
  large: 'w-[min(880px,calc(100vw-32px))]',
};

interface DialogHeaderProps {
  title: string;
  titleId: string;
  description?: string;
  descriptionId: string;
  onClose: () => void;
}

function DialogHeader({
  title,
  titleId,
  description,
  descriptionId,
  onClose,
}: DialogHeaderProps) {
  return (
    <header className="flex flex-col gap-1 px-6 pt-5 pb-1">
      <div className="flex items-center gap-3">
        <h2 id={titleId} className="flex-1 text-h2 font-bold">
          {title}
        </h2>
        <button
          type="button"
          aria-label="닫기"
          title="닫기"
          onClick={onClose}
          className={cx(
            'flex size-5 shrink-0 rounded-sm text-icon hover:text-text [&_svg]:size-5',
            FOCUS_RING,
          )}
        >
          <X aria-hidden />
        </button>
      </div>
      {description && (
        <p id={descriptionId} className="text-body-sm text-text-secondary">
          {description}
        </p>
      )}
    </header>
  );
}

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: DialogSize;
  footer?: ReactNode;
  children?: ReactNode;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  size = 'default',
  footer,
  children,
}: DialogProps) {
  const ref = useModalDialog(open);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      className={cx(
        'm-auto max-h-[calc(100dvh-32px)] overflow-hidden rounded-modal bg-surface p-0 text-text shadow-modal backdrop:bg-surface-overlay',
        SIZE_CLASS[size],
      )}
    >
      <div className="flex max-h-[calc(100dvh-32px)] flex-col">
        <DialogHeader
          title={title}
          titleId={titleId}
          description={description}
          descriptionId={descriptionId}
          onClose={onClose}
        />
        {children && (
          <div className="min-h-0 overflow-y-auto px-6 py-4">{children}</div>
        )}
        {footer && (
          <footer className="flex justify-end gap-2 px-6 pt-2 pb-6">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}

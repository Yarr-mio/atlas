import { X } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { cx } from '@/ui/cx';
import { IconButton } from '@/ui/IconButton';
import { useModalDialog } from '@/ui/useModalDialog';

export type DialogSize = 'default' | 'large';

const SIZE_CLASS: Record<DialogSize, string> = {
  default: 'w-[min(480px,calc(100vw-32px))]',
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
    <header className="flex items-start gap-3 px-6 pt-5 pb-1">
      <div className="flex flex-1 flex-col gap-1">
        <h2 id={titleId} className="text-h2 font-bold">
          {title}
        </h2>
        {description && (
          <p id={descriptionId} className="text-body text-text-secondary">
            {description}
          </p>
        )}
      </div>
      <IconButton
        label="닫기"
        size="sm"
        icon={<X aria-hidden />}
        onClick={onClose}
      />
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
        'm-auto rounded-modal bg-surface p-0 text-text shadow-modal backdrop:bg-surface-overlay',
        SIZE_CLASS[size],
      )}
    >
      <DialogHeader
        title={title}
        titleId={titleId}
        description={description}
        descriptionId={descriptionId}
        onClose={onClose}
      />
      {children && <div className="px-6 py-4">{children}</div>}
      {footer && (
        <footer className="flex justify-end gap-2 px-6 pt-2 pb-6">
          {footer}
        </footer>
      )}
    </dialog>
  );
}

import { useCallback, useId, useState } from 'react';
import type { KeyboardEvent, ReactNode, ToggleEvent } from 'react';
import { cx } from '@/ui/cx';

const TOGGLE_STATE = { open: 'open', closed: 'closed' } as const;

export type PopoverRole = 'menu' | 'dialog' | 'listbox';

export interface PopoverTriggerProps {
  popoverTarget: string;
  'aria-expanded': boolean;
  'aria-haspopup'?: PopoverRole;
}

export interface PopoverProps {
  trigger: (props: PopoverTriggerProps) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  role?: PopoverRole;
  label?: string;
  className?: string;
  onOpen?: (panel: HTMLDivElement) => void;
  onOpenChange?: (open: boolean) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
}

export function Popover({
  trigger,
  children,
  role,
  label,
  className,
  onOpen,
  onOpenChange,
  onKeyDown,
}: PopoverProps) {
  const id = useId();
  const [open, setOpen] = useState(false);

  const close = useCallback(
    () => document.getElementById(id)?.hidePopover(),
    [id],
  );

  const handleToggle = (event: ToggleEvent<HTMLDivElement>) => {
    const isOpen = event.newState === TOGGLE_STATE.open;
    setOpen(isOpen);
    onOpenChange?.(isOpen);
    if (isOpen) {
      onOpen?.(event.currentTarget);
    }
  };

  return (
    <>
      {trigger({
        popoverTarget: id,
        'aria-expanded': open,
        'aria-haspopup': role,
      })}
      <div
        id={id}
        popover="auto"
        role={role}
        aria-label={label}
        onToggle={handleToggle}
        onKeyDown={onKeyDown}
        className={cx(
          'inset-auto m-0 mt-1 min-w-40 rounded-control border border-border-subtle bg-surface p-1 text-text shadow-popover [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block,flip-inline]',
          className,
        )}
      >
        {typeof children === 'function' ? children(close) : children}
      </div>
    </>
  );
}

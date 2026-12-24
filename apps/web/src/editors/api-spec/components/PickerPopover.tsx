import { type ReactNode, useState } from 'react';
import { Popover, type PopoverTriggerProps } from '@/ui';

export interface PickerPopoverProps {
  label: string;
  trigger: (props: PopoverTriggerProps) => ReactNode;
  children: (close: () => void) => ReactNode;
}

/** 줄마다 있는 고르기 창. 표가 길어도 가볍게, 열려 있는 동안에만 안을 그린다 */
export function PickerPopover({
  label,
  trigger,
  children,
}: PickerPopoverProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      role="dialog"
      label={label}
      trigger={(props) => trigger(props)}
      onOpen={(panel) => {
        setOpen(true);
        panel.addEventListener('beforetoggle', () => setOpen(false), {
          once: true,
        });
      }}
    >
      {(close) => open && children(close)}
    </Popover>
  );
}

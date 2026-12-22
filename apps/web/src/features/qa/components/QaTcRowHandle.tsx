import { GripVertical } from 'lucide-react';
import type { PointerEvent } from 'react';
import { IconButton, Menu, MenuItem, type PopoverTriggerProps } from '@/ui';

export interface QaTcRowHandleProps {
  index: number;
  first: boolean;
  last: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDragStart: (event: PointerEvent<HTMLElement>) => void;
}

function HandleTrigger({
  triggerProps,
  index,
  onDragStart,
}: {
  triggerProps: PopoverTriggerProps;
  index: number;
  onDragStart: (event: PointerEvent<HTMLElement>) => void;
}) {
  return (
    <IconButton
      {...triggerProps}
      label={`${index + 1}행 이동`}
      variant="ghost"
      size="sm"
      icon={<GripVertical aria-hidden />}
      draggable={false}
      onPointerDown={(event) => {
        event.stopPropagation();
        onDragStart(event);
      }}
      onMouseDown={(event) => event.stopPropagation()}
    />
  );
}

/** 행 이동 손잡이, 드래그와 위로 / 아래로 이동 메뉴 */
export function QaTcRowHandle(props: QaTcRowHandleProps) {
  return (
    <Menu
      label={`${props.index + 1}행 이동 메뉴`}
      trigger={(triggerProps) => (
        <HandleTrigger
          triggerProps={triggerProps}
          index={props.index}
          onDragStart={props.onDragStart}
        />
      )}
    >
      <MenuItem disabled={props.first} onSelect={props.onMoveUp}>
        위로 이동
      </MenuItem>
      <MenuItem disabled={props.last} onSelect={props.onMoveDown}>
        아래로 이동
      </MenuItem>
    </Menu>
  );
}

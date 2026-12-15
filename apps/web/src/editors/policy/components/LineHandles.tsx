import { GripVertical } from 'lucide-react';
import type { PointerEvent } from 'react';
import {
  reorderSource,
  type ReorderKind,
} from '@/editors/policy/lib/reorder-drag';
import { ResizeAxis } from '@/editors/policy/hooks/use-resize';
import { cx } from '@/ui';

export interface ReorderGripProps {
  kind: ReorderKind;
  tableId: string;
  id: string;
  label: string;
  /** 보이게 하는 hover 그룹 클래스 */
  hoverClass: string;
}

/** 행 · 열 손잡이(⠿, POL-24). 줄에 마우스를 올리면 보인다 */
export function ReorderGrip({
  kind,
  tableId,
  id,
  label,
  hoverClass,
}: ReorderGripProps) {
  return (
    <span
      aria-label={label}
      {...reorderSource(kind, tableId, id)}
      className={cx(
        'invisible shrink-0 cursor-grab text-icon-subtle [&_svg]:size-3.5',
        hoverClass,
      )}
    >
      <GripVertical aria-hidden />
    </span>
  );
}

const RESIZE_CLASS: Readonly<Record<ResizeAxis, string>> = {
  [ResizeAxis.Width]: 'inset-y-0 -right-0.5 w-1 cursor-col-resize',
  [ResizeAxis.Height]: 'inset-x-0 -bottom-0.5 h-1 cursor-row-resize',
};

export interface ResizeHandleProps {
  axis: ResizeAxis;
  onPointerDown: (event: PointerEvent<HTMLSpanElement>) => void;
}

/** 머리글 오른쪽 경계 · 행 번호 아래 경계(POL-26) */
export function ResizeHandle({ axis, onPointerDown }: ResizeHandleProps) {
  return (
    <span
      aria-hidden
      onPointerDown={onPointerDown}
      className={cx('absolute hover:bg-border-focus', RESIZE_CLASS[axis])}
    />
  );
}

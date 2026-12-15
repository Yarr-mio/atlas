import type { PolicyRowView } from '@polaris/doc-model';
import type { PointerEvent } from 'react';
import {
  NUMBER_LINE,
  rowHeightOf,
  rowLine,
} from '@/editors/policy/lib/grid-layout';
import { MIN_ROW_HEIGHT } from '@/editors/policy/lib/policy-config';
import {
  ReorderGrip,
  ResizeHandle,
} from '@/editors/policy/components/LineHandles';
import { ReorderKind, reorderTarget } from '@/editors/policy/lib/reorder-drag';
import { useTableCard } from '@/editors/policy/hooks/table-card-context';
import { SelectionKind } from '@/editors/policy/lib/table-selection';
import { ResizeAxis } from '@/editors/policy/hooks/use-resize';
import { cx } from '@/ui';

export interface RowNumberCellProps {
  row: PolicyRowView;
  index: number;
}

/** `#` 칸: 누르거나 끌어 행을 고르고(POL-23), ⠿로 옮기고(POL-24), 아래 경계로 높이를 바꾼다(POL-26) */
export function RowNumberCell({ row, index }: RowNumberCellProps) {
  const { table, box, selection, commands, resizePreview, startResize } =
    useTableCard();
  const selected =
    selection.selection?.kind === SelectionKind.Rows &&
    box !== null &&
    index >= box.rowStart &&
    index <= box.rowEnd;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button === 0) {
      selection.pressLine(SelectionKind.Rows, row.id, event.shiftKey);
    }
  };

  return (
    <div
      role="rowheader"
      aria-label={`${index + 1}행`}
      aria-selected={selected}
      onPointerDown={handlePointerDown}
      onPointerEnter={() => selection.enterLine(SelectionKind.Rows, row.id)}
      {...reorderTarget({
        kind: ReorderKind.Row,
        tableId: table.id,
        index,
        onMove: commands.moveRow,
      })}
      style={{ gridRow: rowLine(index), gridColumn: NUMBER_LINE }}
      className={cx(
        'group/row relative flex cursor-pointer items-start gap-0.5 border-r border-b border-border-subtle px-1 py-1.5 text-caption text-text-tertiary select-none',
        selected && 'bg-accent-subtle text-text-accent',
      )}
    >
      <ReorderGrip
        kind={ReorderKind.Row}
        tableId={table.id}
        id={row.id}
        label={`${index + 1}행 옮기기`}
        hoverClass="group-hover/row:visible"
      />
      {index + 1}
      <ResizeHandle
        axis={ResizeAxis.Height}
        onPointerDown={(event) =>
          startResize(event, {
            id: row.id,
            axis: ResizeAxis.Height,
            size: rowHeightOf(row, resizePreview),
            min: MIN_ROW_HEIGHT,
            commit: (height) => commands.setRowHeight(row.id, height),
          })
        }
      />
    </div>
  );
}

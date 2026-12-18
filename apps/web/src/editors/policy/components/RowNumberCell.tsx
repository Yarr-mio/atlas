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
import { usePolicyEditor } from '@/editors/policy/hooks/policy-editor-context';
import { useTableCard } from '@/editors/policy/hooks/table-card-context';
import { SelectionKind } from '@/editors/policy/lib/table-selection';
import { ResizeAxis } from '@/editors/policy/hooks/use-resize';
import { cx } from '@/ui';

export interface RowNumberCellProps {
  row: PolicyRowView;
  index: number;
}

/** 행 번호 아래 `연결 편집`(POL-12 · C03). 누르면 그 행이 골라지고 연결 패널이 열린다(PRD-11과 같다) */
function EditLinksButton({ row, index }: RowNumberCellProps) {
  const { editLinks } = usePolicyEditor();
  return (
    <button
      type="button"
      aria-label={`${index + 1}행 연결 편집`}
      onClick={() => editLinks(row.id)}
      className="nodrag text-left text-caption whitespace-nowrap text-text-accent hover:underline"
    >
      연결 편집
    </button>
  );
}

/** 연결 패널이 열린 행인지, 고른 행처럼 보이는지(연결 패널이 열린 행 · 고른 행 범위) */
function useRowMarks(rowId: string, index: number) {
  const { box, selection } = useTableCard();
  const { linkRowId } = usePolicyEditor();
  const linked = linkRowId === rowId;
  const selected =
    linked ||
    (selection.selection?.kind === SelectionKind.Rows &&
      box !== null &&
      index >= box.rowStart &&
      index <= box.rowEnd);
  return { linked, selected };
}

/**
 * `#` 칸: 누르거나 끌어 행을 고르고(POL-23), ⠿로 옮기고(POL-24), 아래 경계로 높이를 바꾼다(POL-26).
 * 번호 아래 `연결 편집`(POL-12). 연결 패널이 열린 행도 고른 행처럼 보인다
 */
export function RowNumberCell({ row, index }: RowNumberCellProps) {
  const { table, selection, commands, resizePreview, startResize } =
    useTableCard();
  const { linkRowRef } = usePolicyEditor();
  const { linked, selected } = useRowMarks(row.id, index);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button === 0) {
      selection.pressLine(SelectionKind.Rows, row.id, event.shiftKey);
    }
  };

  return (
    <div
      ref={linked ? linkRowRef : undefined}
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
        'group/row relative flex cursor-pointer flex-col items-start border-r border-b border-border-subtle px-1 py-1 text-caption leading-4 text-text-tertiary select-none',
        selected && 'bg-accent-subtle text-text-accent',
      )}
    >
      <span className="flex items-start gap-0.5">
        <ReorderGrip
          kind={ReorderKind.Row}
          tableId={table.id}
          id={row.id}
          label={`${index + 1}행 옮기기`}
          hoverClass="group-hover/row:visible"
        />
        {index + 1}
      </span>
      <EditLinksButton row={row} index={index} />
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

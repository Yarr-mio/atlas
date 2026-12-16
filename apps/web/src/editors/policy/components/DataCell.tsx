import type { PolicyColumnView, PolicyRowView } from '@polaris/doc-model';
import type { PointerEvent } from 'react';
import { CellBlocks } from '@/editors/policy/components/CellBlocks';
import { CellBodyEditor } from '@/editors/policy/components/CellBodyEditor';
import {
  type CellSpan,
  columnLine,
  rowLine,
} from '@/editors/policy/lib/grid-layout';
import { useTableCard } from '@/editors/policy/hooks/table-card-context';
import { inBox, isSingleCell } from '@/editors/policy/lib/table-selection';
import { cx } from '@/ui';
import '@/editors/policy/components/policy-cell.css';

export interface DataCellProps {
  row: PolicyRowView;
  rowIndex: number;
  column: PolicyColumnView;
  columnIndex: number;
  span: CellSpan;
}

/** 셀 하나: 누르면 고르고(끌면 범위), 한 칸만 고른 채 떼면 바로 편집(POL-21 · 22) */
export function DataCell({
  row,
  rowIndex,
  column,
  columnIndex,
  span,
}: DataCellProps) {
  const { box, selection, editing, setEditing } = useTableCard();
  const cell = { rowId: row.id, columnId: column.id };
  const isEditing = editing?.rowId === row.id && editing.columnId === column.id;
  const selected = inBox(box, rowIndex, columnIndex);
  const label = `${rowIndex + 1}행 ${column.title}`;
  const blocks = row.blocks[column.id];

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (isEditing || event.button !== 0) {
      return;
    }
    setEditing(null);
    selection.pressCell(cell, event.shiftKey);
  };

  const handleClick = () => {
    if (!isEditing && isSingleCell(selection.selection)) {
      setEditing(cell);
    }
  };

  return (
    <div
      role="gridcell"
      aria-label={label}
      aria-selected={selected}
      onPointerDown={handlePointerDown}
      onPointerEnter={() => selection.enterCell(cell)}
      onClick={handleClick}
      style={{
        gridRow: `${rowLine(rowIndex)} / span ${span.rowSpan}`,
        gridColumn: `${columnLine(columnIndex)} / span ${span.columnSpan}`,
      }}
      className={cx(
        'min-w-0 border-r border-b border-border-subtle px-2 py-1.5 text-body-sm',
        selected && 'bg-surface-selected',
        isEditing && 'cursor-text ring-2 ring-border-focus ring-inset',
      )}
    >
      {isEditing ? (
        <CellBodyEditor
          cell={cell}
          label={label}
          onDone={() => setEditing(null)}
        />
      ) : (
        blocks && (
          <CellBlocks blocks={blocks} fallback={row.cells[column.id] ?? ''} />
        )
      )}
    </div>
  );
}

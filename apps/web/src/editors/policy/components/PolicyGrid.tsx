import { Plus } from 'lucide-react';
import { type KeyboardEvent, useMemo } from 'react';
import { ColumnHeader } from '@/editors/policy/components/ColumnHeader';
import { DataCell } from '@/editors/policy/components/DataCell';
import {
  columnLine,
  gridTemplate,
  HEADER_LINE,
  NUMBER_LINE,
  spanAt,
  spanMap,
} from '@/editors/policy/lib/grid-layout';
import { headerToneClass } from '@/editors/policy/lib/policy-tones';
import { RowDropZone } from '@/editors/policy/relations/components/RowDropZone';
import { RowEdgeCell } from '@/editors/policy/components/RowEdgeCell';
import { RowNumberCell } from '@/editors/policy/components/RowNumberCell';
import { useTableCard } from '@/editors/policy/hooks/table-card-context';
import { cx } from '@/ui';

export interface PolicyGridProps {
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

function HeaderRow() {
  const { table, commands, setRenaming } = useTableCard();
  const edge = columnLine(table.columns.length);
  const headerClass = headerToneClass(table.headerTone);
  return (
    <>
      <div
        role="columnheader"
        style={{ gridRow: HEADER_LINE, gridColumn: NUMBER_LINE }}
        className={cx(
          'border-r border-b border-border-subtle px-2 py-1.5 text-caption text-text-tertiary',
          headerClass,
        )}
      >
        #
      </div>
      {table.columns.map((column, index) => (
        <ColumnHeader key={column.id} column={column} index={index} />
      ))}
      <button
        type="button"
        aria-label="열 추가"
        title="열 추가"
        onClick={() => setRenaming(commands.addColumn())}
        style={{ gridRow: HEADER_LINE, gridColumn: edge }}
        className={cx(
          'flex items-center justify-center border-b border-border-subtle text-icon hover:bg-surface-hover [&_svg]:size-3.5',
          headerClass,
        )}
      >
        <Plus aria-hidden />
      </button>
    </>
  );
}

/** 표 격자(CSS grid): 머리글 · 행 번호 · 셀(병합은 칸 넓이) · 행 연결점 */
export function PolicyGrid({ onKeyDown }: PolicyGridProps) {
  const { table, resizePreview } = useTableCard();
  const spans = useMemo(() => spanMap(table), [table]);
  const edge = columnLine(table.columns.length);
  return (
    <div
      role="grid"
      aria-label={`${table.title} 표`}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={gridTemplate(table, resizePreview)}
      className="nodrag nopan grid outline-none"
    >
      <HeaderRow />
      {table.rows.map((row, rowIndex) => (
        <div key={row.id} role="row" className="contents">
          <RowNumberCell row={row} index={rowIndex} />
          {table.columns.map((column, columnIndex) => {
            const span = spanAt(spans, rowIndex, columnIndex);
            return span ? (
              <DataCell
                key={column.id}
                row={row}
                rowIndex={rowIndex}
                column={column}
                columnIndex={columnIndex}
                span={span}
              />
            ) : null;
          })}
          <RowDropZone row={row} index={rowIndex} />
          <RowEdgeCell row={row} index={rowIndex} line={edge} />
        </div>
      ))}
    </div>
  );
}

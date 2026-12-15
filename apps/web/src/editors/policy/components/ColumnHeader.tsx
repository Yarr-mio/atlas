import type { PolicyColumnView } from '@polaris/doc-model';
import type { PointerEvent } from 'react';
import { ColumnTitleInput } from '@/editors/policy/components/ColumnTitleInput';
import {
  columnLine,
  columnWidthOf,
  HEADER_LINE,
} from '@/editors/policy/lib/grid-layout';
import { MIN_COLUMN_WIDTH } from '@/editors/policy/lib/policy-config';
import { headerToneClass } from '@/editors/policy/lib/policy-tones';
import {
  ReorderGrip,
  ResizeHandle,
} from '@/editors/policy/components/LineHandles';
import { ReorderKind, reorderTarget } from '@/editors/policy/lib/reorder-drag';
import { useTableCard } from '@/editors/policy/hooks/table-card-context';
import { SelectionKind } from '@/editors/policy/lib/table-selection';
import { ResizeAxis } from '@/editors/policy/hooks/use-resize';
import { cx } from '@/ui';

export interface ColumnHeaderProps {
  column: PolicyColumnView;
  index: number;
}

function ColumnTitle({ column }: { column: PolicyColumnView }) {
  const { commands, renaming, setRenaming } = useTableCard();
  if (renaming !== column.id) {
    return <span className="truncate">{column.title}</span>;
  }
  return (
    <ColumnTitleInput
      title={column.title}
      onCommit={(title) => {
        commands.renameColumn(column.id, title);
        setRenaming(null);
      }}
      onCancel={() => setRenaming(null)}
    />
  );
}

/**
 * 열 제목: 누르거나 끌어 열을 고르고(POL-23), 두 번 눌러 이름을 바꾸고(POL-25),
 * ⠿로 옮기고(POL-24), 오른쪽 경계로 너비를 바꾼다(POL-26)
 */
export function ColumnHeader({ column, index }: ColumnHeaderProps) {
  const card = useTableCard();
  const { table, box, selection, commands, renaming, setRenaming } = card;
  const selected =
    selection.selection?.kind === SelectionKind.Columns &&
    box !== null &&
    index >= box.columnStart &&
    index <= box.columnEnd;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button === 0 && renaming !== column.id) {
      selection.pressLine(SelectionKind.Columns, column.id, event.shiftKey);
    }
  };

  return (
    <div
      role="columnheader"
      aria-label={column.title}
      aria-selected={selected}
      onPointerDown={handlePointerDown}
      onPointerEnter={() =>
        selection.enterLine(SelectionKind.Columns, column.id)
      }
      onDoubleClick={() => setRenaming(column.id)}
      {...reorderTarget({
        kind: ReorderKind.Column,
        tableId: table.id,
        index,
        onMove: commands.moveColumn,
      })}
      style={{ gridRow: HEADER_LINE, gridColumn: columnLine(index) }}
      className={cx(
        'group/column relative flex min-w-0 cursor-pointer items-center gap-0.5 border-r border-b border-border-subtle px-1 py-1.5 text-caption font-medium select-none',
        selected
          ? 'bg-accent-subtle text-text-accent'
          : headerToneClass(table.headerTone),
      )}
    >
      <ReorderGrip
        kind={ReorderKind.Column}
        tableId={table.id}
        id={column.id}
        label={`${column.title} 열 옮기기`}
        hoverClass="group-hover/column:visible"
      />
      <ColumnTitle column={column} />
      <ResizeHandle
        axis={ResizeAxis.Width}
        onPointerDown={(event) =>
          card.startResize(event, {
            id: column.id,
            axis: ResizeAxis.Width,
            size: columnWidthOf(column, card.resizePreview),
            min: MIN_COLUMN_WIDTH,
            commit: (width) => commands.setColumnWidth(column.id, width),
          })
        }
      />
    </div>
  );
}

import {
  QA_TC_LABEL_MAX,
  QA_TC_NAME_MAX,
  QA_TC_TITLE_MAX,
  type QaTcColumn,
  type QaTcRow,
} from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import type { PointerEvent } from 'react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { columnHeadLabel, rowNameLabel } from '@/features/qa/lib/qa-tc-view';
import { cx, IconButton } from '@/ui';
import { QaTcColumnKind } from '@polaris/schema';
import {
  QaTcColumnMenu,
  QaTcEnvColumnTitle,
} from '@/features/qa/components/QaTcEnvColumns';
import { QaTcRowMove } from '@/features/qa/components/QaTcRowMove';
export {
  QA_TC_CELL,
  QA_TC_HEAD,
} from '@/features/qa/components/qa-tc-grid-style';
import {
  QA_TC_CELL,
  QA_TC_HEAD,
} from '@/features/qa/components/qa-tc-grid-style';
import {
  QaTcDataCell,
  QaTcFixedCells,
} from '@/features/qa/components/QaTcRowCells';

export interface QaTcGridContext {
  sheetId: string;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onDelete: (kind: 'row' | 'column', itemId: string) => void;
  onNotice: (message: string | null) => void;
  rowCount: number;
  hideResult: boolean;
  onMoveRow: (rowId: string, afterRowId: string | null) => void;
  onDragStart: (rowId: string, event: PointerEvent<HTMLElement>) => void;
  rowIds: readonly string[];
  draggingId: string | null;
}

function DeleteButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <IconButton
      label={label}
      variant="ghost"
      size="sm"
      icon={<Trash2 aria-hidden />}
      onClick={onClick}
    />
  );
}

export function QaTcColumnHead({
  column,
  index,
  ctx,
}: {
  column: QaTcColumn;
  index: number;
  ctx: QaTcGridContext;
}) {
  const head = columnHeadLabel(index, column.label);
  const location = {
    sheetId: ctx.sheetId,
    rowId: null,
    columnId: column.id,
  };
  return (
    <>
      <th className={cx(QA_TC_HEAD, 'min-w-44')}>
        <div className="flex items-center">
          <div className="min-w-0 flex-1">
            <QaTcCellInput
              label={`${head} 열 머리`}
              value={column.label}
              placeholder={columnHeadLabel(index, '')}
              maxLength={QA_TC_LABEL_MAX}
              readOnly={ctx.readOnly}
              location={location}
              peers={ctx.peers}
              onLocate={ctx.onLocate}
              onWrite={(value) =>
                ctx.actions.setColumn(ctx.sheetId, column.id, 'label', value)
              }
            />
          </div>
          {!ctx.readOnly && column.kind === QaTcColumnKind.envResult && (
            <QaTcColumnMenu column={column} ctx={ctx} onNotice={ctx.onNotice} />
          )}
          {!ctx.readOnly && column.kind !== QaTcColumnKind.envResult && (
            <>
              <QaTcColumnMenu
                column={column}
                ctx={ctx}
                onNotice={ctx.onNotice}
              />
              <DeleteButton
                label={`${head} 열 삭제`}
                onClick={() => ctx.onDelete('column', column.id)}
              />
            </>
          )}
        </div>
      </th>
    </>
  );
}

export function QaTcColumnTitle({
  column,
  index,
  ctx,
}: {
  column: QaTcColumn;
  index: number;
  ctx: QaTcGridContext;
}) {
  if (column.kind === QaTcColumnKind.envResult) {
    return (
      <th className={QA_TC_HEAD}>
        <QaTcEnvColumnTitle column={column} ctx={ctx} peers={ctx.peers} />
      </th>
    );
  }
  return (
    <th className={QA_TC_HEAD}>
      <QaTcCellInput
        label={`${columnHeadLabel(index, column.label)} 열 제목`}
        value={column.title}
        maxLength={QA_TC_TITLE_MAX}
        readOnly={ctx.readOnly}
        location={{ sheetId: ctx.sheetId, rowId: null, columnId: column.id }}
        peers={ctx.peers}
        onLocate={ctx.onLocate}
        onWrite={(value) =>
          ctx.actions.setColumn(ctx.sheetId, column.id, 'title', value)
        }
      />
    </th>
  );
}

function RowName({
  row,
  index,
  ctx,
}: {
  row: QaTcRow;
  index: number;
  ctx: QaTcGridContext;
}) {
  return (
    <th
      scope="row"
      className={cx(
        QA_TC_CELL,
        'font-normal',
        ctx.draggingId === row.id && 'bg-surface-selected',
      )}
      data-tc-row-id={row.id}
    >
      <div className="flex items-center">
        <QaTcRowMove rowId={row.id} index={index} ctx={ctx} />
        <div className="min-w-0 flex-1">
          <QaTcCellInput
            label={`${index + 1}행 이름`}
            value={row.name}
            placeholder={rowNameLabel('', index)}
            maxLength={QA_TC_NAME_MAX}
            readOnly={ctx.readOnly}
            location={{ sheetId: ctx.sheetId, rowId: row.id, columnId: null }}
            peers={ctx.peers}
            onLocate={ctx.onLocate}
            onWrite={(value) =>
              ctx.actions.setRowField(ctx.sheetId, row.id, 'name', value)
            }
            point={{ row: index, col: 0 }}
          />
        </div>
        {!ctx.readOnly && (
          <DeleteButton
            label={`${index + 1}행 삭제`}
            onClick={() => ctx.onDelete('row', row.id)}
          />
        )}
      </div>
    </th>
  );
}

export function QaTcRowView({
  row,
  index,
  columns,
  ctx,
}: {
  row: QaTcRow;
  index: number;
  columns: readonly QaTcColumn[];
  ctx: QaTcGridContext;
}) {
  const rowLocation = { sheetId: ctx.sheetId, rowId: row.id, columnId: null };
  return (
    <tr
      data-tc-row-id={row.id}
      className={ctx.draggingId === row.id ? 'opacity-60' : undefined}
    >
      <RowName row={row} index={index} ctx={ctx} />
      {columns.map((column, columnIndex) => (
        <QaTcDataCell
          key={column.id}
          row={row}
          index={index}
          column={column}
          columnIndex={columnIndex}
          ctx={ctx}
        />
      ))}
      {!ctx.readOnly && <td className={QA_TC_CELL} aria-hidden />}
      <QaTcFixedCells
        row={row}
        index={index}
        ctx={ctx}
        location={rowLocation}
        columns={columns}
      />
      {!ctx.readOnly && <td className={QA_TC_CELL} />}
    </tr>
  );
}

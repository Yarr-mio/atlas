import {
  QA_TC_CELL_MAX,
  QA_TC_LABEL_MAX,
  QA_TC_NAME_MAX,
  QA_TC_NOTE_MAX,
  QA_TC_TITLE_MAX,
  type QaTcColumn,
  type QaTcRow,
} from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import { QaTcResultSelect } from '@/features/qa/components/QaTcResultSelect';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { columnHeadLabel, rowNameLabel } from '@/features/qa/lib/qa-tc-view';
import { cx, IconButton } from '@/ui';

const RESULT_OFFSET = 1;
const NOTE_OFFSET = 2;

export const QA_TC_CELL =
  'border-r border-b border-border-subtle bg-surface p-0 align-top';
export const QA_TC_HEAD =
  'border-r border-b border-border-subtle bg-surface-subtle p-0 text-caption font-medium text-text-secondary';

export interface QaTcGridContext {
  sheetId: string;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onDelete: (kind: 'row' | 'column', itemId: string) => void;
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
          {!ctx.readOnly && (
            <DeleteButton
              label={`${head} 열 삭제`}
              onClick={() => ctx.onDelete('column', column.id)}
            />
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
    <th scope="row" className={cx(QA_TC_CELL, 'font-normal')}>
      <div className="flex items-center">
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

function FixedCells({
  row,
  index,
  ctx,
  location,
  columns,
}: {
  row: QaTcRow;
  index: number;
  ctx: QaTcGridContext;
  location: QaTcLocation;
  columns: readonly QaTcColumn[];
}) {
  return (
    <>
      <td className={QA_TC_CELL}>
        <QaTcResultSelect
          label={`${index + 1}행 결과`}
          value={row.result}
          readOnly={ctx.readOnly}
          location={location}
          peers={ctx.peers}
          onLocate={ctx.onLocate}
          onChange={(result) =>
            ctx.actions.setResult(ctx.sheetId, row.id, result)
          }
          point={{ row: index, col: columns.length + RESULT_OFFSET }}
        />
      </td>
      <td className={QA_TC_CELL}>
        <QaTcCellInput
          label={`${index + 1}행 비고`}
          value={row.note}
          maxLength={QA_TC_NOTE_MAX}
          multiline
          readOnly={ctx.readOnly}
          location={location}
          peers={ctx.peers}
          onLocate={ctx.onLocate}
          onWrite={(value) =>
            ctx.actions.setRowField(ctx.sheetId, row.id, 'note', value)
          }
          point={{ row: index, col: columns.length + NOTE_OFFSET }}
        />
      </td>
    </>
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
    <tr>
      <RowName row={row} index={index} ctx={ctx} />
      {columns.map((column, columnIndex) => (
        <td key={column.id} className={QA_TC_CELL}>
          <QaTcCellInput
            label={`${index + 1}행 ${column.title || columnHeadLabel(columnIndex, column.label)}`}
            value={row.cells[column.id] ?? ''}
            maxLength={QA_TC_CELL_MAX}
            multiline
            readOnly={ctx.readOnly}
            location={{
              sheetId: ctx.sheetId,
              rowId: row.id,
              columnId: column.id,
            }}
            peers={ctx.peers}
            onLocate={ctx.onLocate}
            onWrite={(value) =>
              ctx.actions.setCell(ctx.sheetId, row.id, column.id, value)
            }
            point={{ row: index, col: columnIndex + 1 }}
          />
        </td>
      ))}
      <FixedCells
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

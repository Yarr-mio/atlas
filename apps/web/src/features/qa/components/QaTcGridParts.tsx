import {
  QA_TC_TITLE_MAX,
  type QaTcColumn,
  type QaTcRow,
} from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import { QaTcTitleField } from '@/features/qa/components/QaTcTitleField';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import {
  columnHeadLabel,
  columnTitleLabel,
} from '@/features/qa/lib/qa-tc-view';
import { cx, IconButton } from '@/ui';
import { QaTcColumnKind } from '@polaris/schema';
import {
  QaTcColumnMenu,
  QaTcEnvColumnTitle,
} from '@/features/qa/components/QaTcEnvColumns';
import { QaTcBlockerCell } from '@/features/qa/components/QaTcBlockerCell';
import { QaTcRowName } from '@/features/qa/components/QaTcRowName';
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
  hideResult: boolean;
  openRowId: string | null;
  onOpenRow: (rowId: string) => void;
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
  const head = columnTitleLabel(index, column);
  const location = {
    sheetId: ctx.sheetId,
    rowId: null,
    columnId: column.id,
  };
  const env = column.kind === QaTcColumnKind.envResult;
  return (
    <>
      <th className={cx(QA_TC_HEAD, 'min-w-44')}>
        <div className="flex items-center">
          <div className="min-w-0 flex-1">
            <ColumnTitleField
              env={env}
              column={column}
              index={index}
              head={head}
              ctx={ctx}
              location={location}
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

function ColumnTitleField({
  env,
  column,
  index,
  head,
  ctx,
  location,
}: {
  env: boolean;
  column: QaTcColumn;
  index: number;
  head: string;
  ctx: QaTcGridContext;
  location: QaTcLocation;
}) {
  if (env) {
    return <QaTcEnvColumnTitle column={column} ctx={ctx} peers={ctx.peers} />;
  }
  return (
    <QaTcTitleField
      column={column}
      index={index}
      head={head}
      ctx={ctx}
      location={location}
    />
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
  const open = ctx.openRowId === row.id;
  return (
    <tr
      data-tc-row-id={row.id}
      className={cx(
        'group',
        open && '[&>td]:bg-surface-selected [&>th]:bg-surface-selected',
      )}
    >
      <QaTcRowName row={row} index={index} columns={columns} ctx={ctx} />
      <QaTcBlockerCell row={row} index={index} ctx={ctx} />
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

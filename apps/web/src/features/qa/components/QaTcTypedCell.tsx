import {
  QA_TC_CELL_MAX,
  QaTcColumnKind,
  QaTcColumnType,
  type QaTcColumn,
} from '@polaris/schema';
import { qaTcColumnTypeOf } from '@polaris/doc-model';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import { QaTcEnvCell } from '@/features/qa/components/QaTcEnvCell';
import { QaTcFormatView } from '@/features/qa/components/QaTcFormatView';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import { QaTcSelectCell } from '@/features/qa/components/QaTcSelectCell';
import { QaTcSlashCell } from '@/features/qa/components/QaTcSlashCell';
import { slashQuery } from '@/features/qa/components/QaTcSlashMenu';
import { QaTcStatusCell } from '@/features/qa/components/QaTcStatusCell';
import { QaTcUrlCell } from '@/features/qa/components/QaTcUrlCell';
import { useQaTcCellKeys } from '@/features/qa/hooks/qa-tc-grid-context';
import type { QaTcLocation } from '@/features/qa/hooks/use-qa-tc-selection';
import { useQaTcFormatCaret } from '@/features/qa/hooks/use-qa-tc-format-caret';
import { qaTcHasFormat } from '@/features/qa/lib/qa-tc-cell-format';
import { qaTcDateInput } from '@/features/qa/lib/qa-tc-date';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';
import { QA_TC_PERSON_AT } from '@/features/qa/lib/qa-tc-slash';
import { Button } from '@/ui';

export function QaTcTypedCell({
  column,
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  rowId,
}: {
  column: QaTcColumn;
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx: QaTcGridContext;
  point: QaTcPoint;
  rowId: string;
}) {
  const type = qaTcColumnTypeOf(column);
  const write = (next: string) =>
    ctx.actions.setCell(
      ctx.sheetId,
      rowId,
      column.id,
      type === QaTcColumnType.date ? qaTcDateInput(next) : next,
    );
  const query = slashQuery(value);
  if (query !== null && !readOnly && column.kind !== QaTcColumnKind.envResult) {
    return (
      <QaTcSlashCell
        value={value}
        label={label}
        readOnly={readOnly}
        location={location}
        ctx={ctx}
        point={point}
        query={query}
        write={write}
        columnId={column.id}
      />
    );
  }
  if (column.kind === QaTcColumnKind.envResult) {
    return envCell({ value, label, readOnly, location, ctx, point, write });
  }
  return typedBody({
    type,
    column,
    value,
    label,
    readOnly,
    location,
    ctx,
    point,
    rowId,
    write,
  });
}

function envCell({
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  write,
}: {
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx: QaTcGridContext;
  point: QaTcPoint;
  write: (value: string) => void;
}) {
  return (
    <QaTcEnvCell
      label={label}
      value={value}
      readOnly={readOnly}
      location={location}
      peers={ctx.peers}
      onLocate={ctx.onLocate}
      onChange={write}
      point={point}
    />
  );
}

function typedBody({
  type,
  column,
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  rowId,
  write,
}: {
  type: string;
  column: QaTcColumn;
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx: QaTcGridContext;
  point: QaTcPoint;
  rowId: string;
  write: (value: string) => void;
}) {
  const choice = choiceCell({
    type,
    column,
    value,
    label,
    readOnly,
    ctx,
    write,
  });
  if (choice) {
    return choice;
  }
  if (type === QaTcColumnType.page) {
    return pageCell(value, () => ctx.onOpenRow(rowId));
  }
  if (type === QaTcColumnType.url) {
    return urlCell({ value, label, readOnly, location, ctx, point, write });
  }
  return (
    <TextOrFormat
      {...{ type, value, label, readOnly, location, ctx, point, write }}
    />
  );
}

function choiceCell({
  type,
  column,
  value,
  label,
  readOnly,
  ctx,
  write,
}: {
  type: string;
  column: QaTcColumn;
  value: string;
  label: string;
  readOnly: boolean;
  ctx: QaTcGridContext;
  write: (value: string) => void;
}) {
  const onOptions = (options: QaTcColumn['options']) =>
    ctx.actions.setColumnOptions(ctx.sheetId, column.id, options ?? []);
  if (type === QaTcColumnType.status) {
    return (
      <QaTcStatusCell
        {...{ column, value, label, readOnly }}
        onWrite={write}
        onOptions={onOptions}
      />
    );
  }
  if (type === QaTcColumnType.select) {
    return (
      <QaTcSelectCell
        {...{ column, value, label, readOnly }}
        onWrite={write}
        onOptions={onOptions}
      />
    );
  }
  return null;
}

function urlCell({
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  write,
}: {
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx: QaTcGridContext;
  point: QaTcPoint;
  write: (value: string) => void;
}) {
  return (
    <QaTcUrlCell
      value={value}
      label={label}
      readOnly={readOnly}
      location={location}
      ctx={ctx}
      point={point}
      write={write}
    />
  );
}

function pageCell(value: string, onOpen: () => void) {
  return (
    <Button variant="ghost" size="sm" onClick={onOpen}>
      {value.trim() === '' ? '페이지 열기' : value}
    </Button>
  );
}

function TextOrFormat({
  type,
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  write,
}: {
  type: string;
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx: QaTcGridContext;
  point: QaTcPoint;
  write: (value: string) => void;
}) {
  const keys = useQaTcCellKeys();
  const formatCaret = useQaTcFormatCaret(label, value);
  if (!keys.isEditing(point) && qaTcHasFormat(value)) {
    return (
      <QaTcFormatView
        value={value}
        onEdit={readOnly ? undefined : () => keys.startEditing(point)}
      />
    );
  }
  return (
    <QaTcCellInput
      label={label}
      value={value}
      maxLength={QA_TC_CELL_MAX}
      multiline={type === QaTcColumnType.text}
      mention={type === QaTcColumnType.text || type === QaTcColumnType.person}
      placeholder={type === QaTcColumnType.date ? 'YYYY-MM-DD' : undefined}
      autoFocus={
        formatCaret ||
        (type === QaTcColumnType.person && value === QA_TC_PERSON_AT)
      }
      readOnly={readOnly}
      location={location}
      peers={ctx.peers}
      onLocate={ctx.onLocate}
      onWrite={write}
      point={point}
    />
  );
}

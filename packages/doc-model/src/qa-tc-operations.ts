import { QaTcOperationType, type QaTcOperation } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  addQaTcColumn,
  addQaTcRow,
  addQaTcSheet,
  deleteQaTcItem,
  QaTcTargetKind,
  setQaTcCell,
  setQaTcNamedField,
  setQaTcRowField,
} from './qa-tc-commands.ts';
import {
  convertQaTcColumnToEnv,
  deleteQaTcRows,
  moveQaTcRow,
} from './qa-tc-env-commands.ts';
import {
  setQaTcColumnOptions,
  setQaTcColumnType,
  setQaTcRowLinks,
} from './qa-tc-column-commands.ts';

type OperationOf<T extends QaTcOperation['type']> = Extract<
  QaTcOperation,
  { type: T }
>;

type Handlers = {
  [K in QaTcOperation['type']]: (
    doc: Y.Doc,
    operation: OperationOf<K>,
    origin?: unknown,
  ) => void;
};

const handlers: Handlers = {
  [QaTcOperationType.set_cell]: (doc, operation, origin) =>
    setQaTcCell(doc, operation, origin),
  [QaTcOperationType.set_result]: (doc, operation, origin) =>
    setQaTcRowField(
      doc,
      { ...operation, field: 'result', value: operation.result },
      origin,
    ),
  [QaTcOperationType.set_note]: (doc, operation, origin) =>
    setQaTcRowField(
      doc,
      { ...operation, field: 'note', value: operation.note },
      origin,
    ),
  [QaTcOperationType.rename_row]: (doc, operation, origin) =>
    setQaTcRowField(
      doc,
      { ...operation, field: 'name', value: operation.name },
      origin,
    ),
  [QaTcOperationType.add_row]: (doc, operation, origin) =>
    addQaTcRow(
      doc,
      {
        sheetId: operation.sheetId,
        id: operation.rowId,
        name: operation.name,
        afterId: operation.afterRowId,
      },
      origin,
    ),
  [QaTcOperationType.delete_row]: (doc, operation, origin) =>
    deleteQaTcRows(
      doc,
      { sheetId: operation.sheetId, rowIds: [operation.rowId] },
      origin,
    ),
  [QaTcOperationType.move_row]: (doc, operation, origin) =>
    moveQaTcRow(doc, operation, origin),
  [QaTcOperationType.convert_column]: (doc, operation, origin) =>
    convertQaTcColumnToEnv(doc, operation, origin),
  [QaTcOperationType.add_column]: (doc, operation, origin) =>
    addQaTcColumn(
      doc,
      {
        ...operation,
        id: operation.columnId,
        afterId: operation.afterColumnId,
        type: operation.columnType,
      },
      origin,
    ),
  [QaTcOperationType.delete_column]: (doc, operation, origin) =>
    deleteQaTcItem(
      doc,
      {
        sheetId: operation.sheetId,
        itemId: operation.columnId,
        type: QaTcTargetKind.column,
      },
      origin,
    ),
  [QaTcOperationType.set_column_label]: (doc, operation, origin) =>
    setQaTcNamedField(
      doc,
      {
        sheetId: operation.sheetId,
        itemId: operation.columnId,
        type: QaTcTargetKind.column,
        field: 'label',
        value: operation.label,
      },
      origin,
    ),
  [QaTcOperationType.set_column_type]: (doc, operation, origin) =>
    setQaTcColumnType(doc, operation, origin),
  [QaTcOperationType.set_column_options]: (doc, operation, origin) =>
    setQaTcColumnOptions(doc, operation, origin),
  [QaTcOperationType.set_row_links]: (doc, operation, origin) =>
    setQaTcRowLinks(doc, operation, origin),
  [QaTcOperationType.set_column_title]: (doc, operation, origin) =>
    setQaTcNamedField(
      doc,
      {
        sheetId: operation.sheetId,
        itemId: operation.columnId,
        type: QaTcTargetKind.column,
        field: 'title',
        value: operation.title,
      },
      origin,
    ),
  [QaTcOperationType.add_sheet]: (doc, operation, origin) =>
    addQaTcSheet(doc, operation, origin),
  [QaTcOperationType.delete_sheet]: (doc, operation, origin) =>
    deleteQaTcItem(
      doc,
      {
        sheetId: operation.sheetId,
        itemId: operation.sheetId,
        type: QaTcTargetKind.sheet,
      },
      origin,
    ),
  [QaTcOperationType.rename_sheet]: (doc, operation, origin) =>
    setQaTcNamedField(
      doc,
      {
        sheetId: operation.sheetId,
        itemId: operation.sheetId,
        type: QaTcTargetKind.sheet,
        field: 'name',
        value: operation.name,
      },
      origin,
    ),
};

/** 기존 TC 변경 작업을 Y.Doc 명령으로 적용 */
export function applyQaTcOperation(
  doc: Y.Doc,
  operation: QaTcOperation,
  origin?: unknown,
): void {
  const handler = handlers[operation.type] as (
    doc: Y.Doc,
    operation: QaTcOperation,
    origin?: unknown,
  ) => void;
  handler(doc, operation, origin);
}

import { HttpStatus } from '@nestjs/common';
import {
  ErrorCode,
  QA_TC_COLUMN_LIMIT,
  QA_TC_CONTENT_MAX_BYTES,
  QA_TC_ROW_LIMIT,
  QA_TC_SHEET_LIMIT,
  QaTcContent,
  QaTcColumnKind,
  QaTcOperationType,
  type QaTcOperation,
  type QaTcRow,
  type QaTcSheet,
} from '@polaris/schema';
import { renumberContentRows } from './qa-tc-content-numbering.ts';
import { AppError } from '@/common/errors/app-error.ts';

type OperationOf<T extends QaTcOperation['type']> = Extract<
  QaTcOperation,
  { type: T }
>;

type Handlers = {
  [K in QaTcOperation['type']]: (
    content: QaTcContent,
    operation: OperationOf<K>,
  ) => void;
};

const IdKind = {
  sheet: 'sheet',
  column: 'column',
  row: 'row',
} as const;
type IdKind = (typeof IdKind)[keyof typeof IdKind];

function invalid(detail: string): AppError {
  return new AppError(ErrorCode.RequestInvalid, HttpStatus.BAD_REQUEST, detail);
}

function limitExceeded(detail: string): AppError {
  return new AppError(
    ErrorCode.QaTcLimitExceeded,
    HttpStatus.BAD_REQUEST,
    detail,
  );
}

import { emptyRow } from './qa-tc-default-content.ts';
import {
  applyColumnType,
  applyRowLinks,
  typedColumn,
} from './qa-tc-json-columns.ts';

export { defaultQaTcContent } from './qa-tc-default-content.ts';

function sheetOf(content: QaTcContent, sheetId: string): QaTcSheet {
  const sheet = content.sheets.find((item) => item.id === sheetId);
  if (!sheet) {
    throw invalid('시트를 찾을 수 없습니다.');
  }
  return sheet;
}

function rowOf(sheet: QaTcSheet, rowId: string): QaTcRow {
  const row = sheet.rows.find((item) => item.id === rowId);
  if (!row) {
    throw invalid('행을 찾을 수 없습니다.');
  }
  return row;
}

function columnOf(sheet: QaTcSheet, columnId: string) {
  const column = sheet.columns.find((item) => item.id === columnId);
  if (!column) {
    throw invalid('열을 찾을 수 없습니다.');
  }
  return column;
}

function idsOf(content: QaTcContent, kind: IdKind): string[] {
  if (kind === IdKind.sheet) {
    return content.sheets.map((sheet) => sheet.id);
  }
  if (kind === IdKind.column) {
    return content.sheets.flatMap((sheet) =>
      sheet.columns.map((column) => column.id),
    );
  }
  return content.sheets.flatMap((sheet) => sheet.rows.map((row) => row.id));
}

function assertNewId(content: QaTcContent, kind: IdKind, id: string): void {
  if (idsOf(content, kind).includes(id)) {
    throw invalid('이미 쓰는 ID입니다.');
  }
}

function assertUniqueIds(
  content: QaTcContent,
  kind: IdKind,
  ids: readonly string[],
): void {
  const seen = new Set<string>();
  for (const id of ids) {
    assertNewId(content, kind, id);
    if (seen.has(id)) {
      throw invalid('이미 쓰는 ID입니다.');
    }
    seen.add(id);
  }
}

/** afterId 기준 삽입 위치, 없으면 끝, null이면 처음 */
function insertIndex<T extends { id: string }>(
  items: readonly T[],
  afterId: string | null | undefined,
): number {
  if (afterId === undefined) {
    return items.length;
  }
  if (afterId === null) {
    return 0;
  }
  const index = items.findIndex((item) => item.id === afterId);
  if (index < 0) {
    throw invalid('넣을 위치를 찾을 수 없습니다.');
  }
  return index + 1;
}

function addRow(
  content: QaTcContent,
  operation: OperationOf<typeof QaTcOperationType.add_row>,
): void {
  const sheet = sheetOf(content, operation.sheetId);
  assertNewId(content, IdKind.row, operation.rowId);
  if (sheet.rows.length >= QA_TC_ROW_LIMIT) {
    throw limitExceeded(`행은 시트당 ${QA_TC_ROW_LIMIT}개까지입니다.`);
  }
  const index = insertIndex(sheet.rows, operation.afterRowId);
  sheet.rows.splice(index, 0, {
    ...emptyRow(operation.rowId),
    name: operation.name ?? '',
  });
}

function addColumn(
  content: QaTcContent,
  operation: OperationOf<typeof QaTcOperationType.add_column>,
): void {
  const sheet = sheetOf(content, operation.sheetId);
  assertNewId(content, IdKind.column, operation.columnId);
  if (sheet.columns.length >= QA_TC_COLUMN_LIMIT) {
    throw limitExceeded(`열은 시트당 ${QA_TC_COLUMN_LIMIT}개까지입니다.`);
  }
  const index = insertIndex(sheet.columns, operation.afterColumnId);
  sheet.columns.splice(index, 0, typedColumn(operation));
}

function deleteColumn(
  content: QaTcContent,
  operation: OperationOf<typeof QaTcOperationType.delete_column>,
): void {
  const sheet = sheetOf(content, operation.sheetId);
  columnOf(sheet, operation.columnId);
  sheet.columns = sheet.columns.filter(
    (column) => column.id !== operation.columnId,
  );
  for (const row of sheet.rows) {
    delete row.cells[operation.columnId];
  }
}

function addSheet(
  content: QaTcContent,
  operation: OperationOf<typeof QaTcOperationType.add_sheet>,
): void {
  assertNewId(content, IdKind.sheet, operation.sheetId);
  if (content.sheets.length >= QA_TC_SHEET_LIMIT) {
    throw limitExceeded(`시트는 ${QA_TC_SHEET_LIMIT}개까지입니다.`);
  }
  assertUniqueIds(
    content,
    IdKind.column,
    operation.columns.map((column) => column.id),
  );
  assertUniqueIds(
    content,
    IdKind.row,
    operation.rows.map((row) => row.id),
  );
  const index = insertIndex(content.sheets, operation.afterSheetId);
  content.sheets.splice(index, 0, {
    id: operation.sheetId,
    name: operation.name,
    columns: operation.columns.map((column) => ({ ...column })),
    rows: operation.rows.map((row) => ({
      ...emptyRow(row.id),
      name: row.name,
    })),
  });
}

function deleteSheet(
  content: QaTcContent,
  operation: OperationOf<typeof QaTcOperationType.delete_sheet>,
): void {
  sheetOf(content, operation.sheetId);
  if (content.sheets.length <= 1) {
    throw invalid('마지막 시트는 삭제할 수 없습니다.');
  }
  content.sheets = content.sheets.filter(
    (sheet) => sheet.id !== operation.sheetId,
  );
}

const handlers: Handlers = {
  [QaTcOperationType.set_cell]: (content, operation) => {
    const sheet = sheetOf(content, operation.sheetId);
    const row = rowOf(sheet, operation.rowId);
    columnOf(sheet, operation.columnId);
    if (operation.value === '') {
      delete row.cells[operation.columnId];
    } else {
      row.cells[operation.columnId] = operation.value;
    }
  },
  [QaTcOperationType.set_result]: (content, operation) => {
    rowOf(sheetOf(content, operation.sheetId), operation.rowId).result =
      operation.result;
  },
  [QaTcOperationType.set_note]: (content, operation) => {
    rowOf(sheetOf(content, operation.sheetId), operation.rowId).note =
      operation.note;
  },
  [QaTcOperationType.add_row]: addRow,
  [QaTcOperationType.delete_row]: (content, operation) => {
    const sheet = sheetOf(content, operation.sheetId);
    rowOf(sheet, operation.rowId);
    const before = sheet.rows.map((row) => ({ id: row.id, name: row.name }));
    sheet.rows = sheet.rows.filter((row) => row.id !== operation.rowId);
    renumberContentRows(sheet, before);
  },
  [QaTcOperationType.move_row]: (content, operation) => {
    const sheet = sheetOf(content, operation.sheetId);
    const row = rowOf(sheet, operation.rowId);
    const before = sheet.rows.map((item) => ({ id: item.id, name: item.name }));
    const remaining = sheet.rows.filter((item) => item.id !== row.id);
    const index = insertIndex(remaining, operation.afterRowId);
    remaining.splice(index, 0, row);
    sheet.rows = remaining;
    renumberContentRows(sheet, before);
  },
  [QaTcOperationType.convert_column]: (content, operation) => {
    const sheet = sheetOf(content, operation.sheetId);
    const column = columnOf(sheet, operation.columnId);
    column.kind = QaTcColumnKind.envResult;
  },
  [QaTcOperationType.rename_row]: (content, operation) => {
    rowOf(sheetOf(content, operation.sheetId), operation.rowId).name =
      operation.name;
  },
  [QaTcOperationType.add_column]: addColumn,
  [QaTcOperationType.delete_column]: deleteColumn,
  [QaTcOperationType.set_column_label]: (content, operation) => {
    columnOf(sheetOf(content, operation.sheetId), operation.columnId).label =
      operation.label;
  },
  [QaTcOperationType.set_column_title]: (content, operation) => {
    columnOf(sheetOf(content, operation.sheetId), operation.columnId).title =
      operation.title;
  },
  [QaTcOperationType.set_column_type]: (content, operation) => {
    applyColumnType(
      columnOf(sheetOf(content, operation.sheetId), operation.columnId),
      operation.columnType,
    );
  },
  [QaTcOperationType.set_column_options]: (content, operation) => {
    columnOf(sheetOf(content, operation.sheetId), operation.columnId).options =
      [...operation.options];
  },
  [QaTcOperationType.set_row_links]: (content, operation) => {
    applyRowLinks(content, operation, rowOf, sheetOf);
  },
  [QaTcOperationType.add_sheet]: addSheet,
  [QaTcOperationType.delete_sheet]: deleteSheet,
  [QaTcOperationType.rename_sheet]: (content, operation) => {
    sheetOf(content, operation.sheetId).name = operation.name;
  },
};

function applyOne(content: QaTcContent, operation: QaTcOperation): void {
  const handler = handlers[operation.type] as (
    content: QaTcContent,
    operation: QaTcOperation,
  ) => void;
  handler(content, operation);
}

/** 변경 목록 적용, 실패 시 예외로 전체 취소 */
export function applyQaTcOperations(
  current: QaTcContent,
  operations: readonly QaTcOperation[],
): QaTcContent {
  const content = structuredClone(current);
  for (const operation of operations) {
    applyOne(content, operation);
  }
  const checked = QaTcContent.safeParse(content);
  if (!checked.success) {
    throw invalid('TC 통합 문서 내용이 올바르지 않습니다.');
  }
  const bytes = Buffer.byteLength(JSON.stringify(checked.data), 'utf8');
  if (bytes > QA_TC_CONTENT_MAX_BYTES) {
    throw limitExceeded('TC 통합 문서 크기가 상한을 넘었습니다.');
  }
  return checked.data;
}

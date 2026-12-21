import {
  QA_TC_COLUMN_LIMIT,
  QA_TC_ROW_LIMIT,
  QA_TC_SHEET_LIMIT,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { keyAfter, keyBetween } from './item-order.ts';
import {
  findQaTcItem,
  putQaTcItem,
  qaTcCellKey,
  qaTcChildren,
  qaTcEntries,
  QaTcItemType,
  QaTcKey,
  type QaTcEntry,
} from './qa-tc-structure.ts';
import { ItemKey, itemsOf } from './structure.ts';

export class QaTcCommandError extends Error {
  readonly reason: 'invalid' | 'limit';

  constructor(reason: 'invalid' | 'limit', message: string) {
    super(message);
    this.reason = reason;
  }
}

function fail(message: string): never {
  throw new QaTcCommandError('invalid', message);
}

function limit(message: string): never {
  throw new QaTcCommandError('limit', message);
}

function positionAfter(
  siblings: readonly QaTcEntry[],
  afterId: string | null | undefined,
): string {
  if (afterId === null) {
    return keyBetween(null, siblings[0]?.pos ?? null);
  }
  if (afterId === undefined) {
    const last = siblings.at(-1);
    return keyAfter(last?.pos ?? null, null);
  }
  const index = siblings.findIndex((entry) => entry.id === afterId);
  const before = siblings[index];
  if (!before) {
    return fail('기준 항목을 찾을 수 없습니다.');
  }
  return keyAfter(before.pos, siblings[index + 1]?.pos ?? null);
}

function assertUnusedId(doc: Y.Doc, id: string): void {
  if (itemsOf(doc).has(id)) {
    fail('이미 사용한 항목 ID입니다.');
  }
}

function sheetItem(doc: Y.Doc, sheetId: string) {
  return (
    findQaTcItem(doc, sheetId, QaTcItemType.sheet) ??
    fail('시트를 찾을 수 없습니다.')
  );
}

function childItem(doc: Y.Doc, sheetId: string, id: string, type: string) {
  sheetItem(doc, sheetId);
  const item = findQaTcItem(doc, id, type);
  if (!item || item.get(QaTcKey.Sheet) !== sheetId) {
    return fail('항목을 찾을 수 없습니다.');
  }
  return item;
}

export interface QaTcSheetInput {
  sheetId: string;
  name: string;
  columns: readonly { id: string; label: string; title: string }[];
  rows: readonly { id: string; name: string }[];
  afterSheetId?: string | null;
}

export function addQaTcSheet(
  doc: Y.Doc,
  input: QaTcSheetInput,
  origin?: unknown,
): void {
  const sheets = qaTcEntries(doc, QaTcItemType.sheet);
  if (sheets.length >= QA_TC_SHEET_LIMIT) {
    limit(`시트는 ${QA_TC_SHEET_LIMIT}개까지입니다.`);
  }
  const ids = [
    input.sheetId,
    ...input.columns.map((column) => column.id),
    ...input.rows.map((row) => row.id),
  ];
  if (new Set(ids).size !== ids.length) {
    fail('항목 ID가 중복되었습니다.');
  }
  for (const id of ids) {
    assertUnusedId(doc, id);
  }
  const pos = positionAfter(sheets, input.afterSheetId);
  doc.transact(() => {
    putQaTcItem(
      doc,
      input.sheetId,
      { [QaTcKey.Type]: QaTcItemType.sheet, [QaTcKey.Name]: input.name },
      pos,
    );
    let columnPos: string | null = null;
    for (const column of input.columns) {
      columnPos = keyAfter(columnPos, null);
      putQaTcItem(
        doc,
        column.id,
        columnFields(input.sheetId, column),
        columnPos,
      );
    }
    let rowPos: string | null = null;
    for (const row of input.rows) {
      rowPos = keyAfter(rowPos, null);
      putQaTcItem(doc, row.id, rowFields(input.sheetId, row.name), rowPos);
    }
  }, origin);
}

function columnFields(
  sheetId: string,
  column: { label: string; title: string },
) {
  return {
    [QaTcKey.Type]: QaTcItemType.column,
    [QaTcKey.Sheet]: sheetId,
    [QaTcKey.Label]: column.label,
    [QaTcKey.Title]: column.title,
  };
}

function rowFields(sheetId: string, name: string) {
  return {
    [QaTcKey.Type]: QaTcItemType.row,
    [QaTcKey.Sheet]: sheetId,
    [QaTcKey.Name]: name,
    [QaTcKey.Result]: null,
    [QaTcKey.Note]: '',
  };
}

export interface QaTcChildInput {
  sheetId: string;
  id: string;
  afterId?: string | null;
}

export function addQaTcRow(
  doc: Y.Doc,
  input: QaTcChildInput & { name?: string },
  origin?: unknown,
): void {
  sheetItem(doc, input.sheetId);
  assertUnusedId(doc, input.id);
  const rows = qaTcChildren(doc, input.sheetId, QaTcItemType.row);
  if (rows.length >= QA_TC_ROW_LIMIT) {
    limit(`행은 ${QA_TC_ROW_LIMIT}개까지입니다.`);
  }
  const pos = positionAfter(rows, input.afterId);
  doc.transact(
    () =>
      putQaTcItem(
        doc,
        input.id,
        rowFields(input.sheetId, input.name ?? ''),
        pos,
      ),
    origin,
  );
}

export function addQaTcColumn(
  doc: Y.Doc,
  input: QaTcChildInput & { label?: string; title?: string },
  origin?: unknown,
): void {
  sheetItem(doc, input.sheetId);
  assertUnusedId(doc, input.id);
  const columns = qaTcChildren(doc, input.sheetId, QaTcItemType.column);
  if (columns.length >= QA_TC_COLUMN_LIMIT) {
    limit(`열은 ${QA_TC_COLUMN_LIMIT}개까지입니다.`);
  }
  const pos = positionAfter(columns, input.afterId);
  doc.transact(
    () =>
      putQaTcItem(
        doc,
        input.id,
        columnFields(input.sheetId, {
          label: input.label ?? '',
          title: input.title ?? '',
        }),
        pos,
      ),
    origin,
  );
}

export function setQaTcCell(
  doc: Y.Doc,
  target: { sheetId: string; rowId: string; columnId: string; value: string },
  origin?: unknown,
): void {
  const row = childItem(doc, target.sheetId, target.rowId, QaTcItemType.row);
  childItem(doc, target.sheetId, target.columnId, QaTcItemType.column);
  doc.transact(
    () => row.set(qaTcCellKey(target.columnId), target.value),
    origin,
  );
}

export function qaTcCellValue(
  doc: Y.Doc,
  rowId: string,
  columnId: string,
): string {
  const value = itemsOf(doc).get(rowId)?.get(qaTcCellKey(columnId));
  return typeof value === 'string' ? value : '';
}

export function setQaTcRowField(
  doc: Y.Doc,
  target: {
    sheetId: string;
    rowId: string;
    field: 'name' | 'note' | 'result';
    value: string | null;
  },
  origin?: unknown,
): void {
  const row = childItem(doc, target.sheetId, target.rowId, QaTcItemType.row);
  doc.transact(() => row.set(target.field, target.value), origin);
}

export const QaTcTargetKind = {
  sheet: 'sheet',
  column: 'column',
  row: 'row',
} as const;

export function setQaTcNamedField(
  doc: Y.Doc,
  target: {
    sheetId: string;
    itemId: string;
    type: 'sheet' | 'column';
    field: 'name' | 'label' | 'title';
    value: string;
  },
  origin?: unknown,
): void {
  const item =
    target.type === QaTcTargetKind.sheet
      ? sheetItem(doc, target.itemId)
      : childItem(doc, target.sheetId, target.itemId, QaTcItemType.column);
  if (
    target.type === QaTcTargetKind.sheet &&
    target.itemId !== target.sheetId
  ) {
    fail('시트를 찾을 수 없습니다.');
  }
  doc.transact(() => item.set(target.field, target.value), origin);
}

/** 소프트 삭제, 마지막 시트는 삭제 불가 */
export function deleteQaTcItem(
  doc: Y.Doc,
  target: { sheetId: string; itemId: string; type: 'sheet' | 'column' | 'row' },
  origin?: unknown,
): void {
  const type = QaTcItemType[target.type];
  const item =
    target.type === QaTcTargetKind.sheet
      ? sheetItem(doc, target.itemId)
      : childItem(doc, target.sheetId, target.itemId, type);
  if (
    target.type === QaTcTargetKind.sheet &&
    qaTcEntries(doc, QaTcItemType.sheet).length <= 1
  ) {
    fail('마지막 시트는 삭제할 수 없습니다.');
  }
  doc.transact(() => item.set(ItemKey.Deleted, true), origin);
}

export function restoreQaTcItem(
  doc: Y.Doc,
  itemId: string,
  origin?: unknown,
): boolean {
  const item = itemsOf(doc).get(itemId);
  if (!item || item.get(ItemKey.Deleted) !== true) {
    return false;
  }
  const type = item.get(QaTcKey.Type);
  if (!Object.values(QaTcItemType).includes(type as never)) {
    return false;
  }
  doc.transact(() => item.delete(ItemKey.Deleted), origin);
  return true;
}

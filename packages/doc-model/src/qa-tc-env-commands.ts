import {
  QA_TC_COLUMN_LIMIT,
  QA_TC_TITLE_MAX,
  QA_TC_DEFAULT_STATUS_OPTIONS,
  QaTcColumnKind,
  QaTcColumnType,
  qaTcEnvColumnName,
  qaTcEnvNameKey,
  qaTcEnvResultValue,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { keyAfter } from './item-order.ts';
import {
  QaTcCommandError,
  addQaTcColumn,
  qaTcCellValue,
} from './qa-tc-commands.ts';
import {
  findQaTcItem,
  isQaTcEnvColumn,
  qaTcCellKey,
  qaTcChildren,
  qaTcText,
  QaTcItemType,
  QaTcKey,
} from './qa-tc-structure.ts';
import { ItemKey, itemsOf } from './structure.ts';
import { renumberQaTcRows, type QaTcNamedRow } from './qa-tc-numbering.ts';

function fail(message: string): never {
  throw new QaTcCommandError('invalid', message);
}

function envColumns(doc: Y.Doc, sheetId: string) {
  return qaTcChildren(doc, sheetId, QaTcItemType.column).filter((column) =>
    isQaTcEnvColumn(column.item),
  );
}

function assertEnvName(
  doc: Y.Doc,
  sheetId: string,
  name: string,
  exceptId?: string,
): string {
  const trimmed = name.trim();
  if (trimmed === '') {
    fail('환경 이름을 입력해 주세요.');
  }
  if (trimmed.length > QA_TC_TITLE_MAX) {
    fail(`환경 이름은 ${QA_TC_TITLE_MAX}자까지입니다.`);
  }
  const key = qaTcEnvNameKey(trimmed);
  const duplicate = envColumns(doc, sheetId).some(
    (column) =>
      column.id !== exceptId &&
      qaTcEnvNameKey(
        qaTcEnvColumnName({
          label: qaTcText(column.item, QaTcKey.Label),
          title: qaTcText(column.item, QaTcKey.Title),
        }),
      ) === key,
  );
  if (duplicate) {
    fail('같은 이름의 환경별 결과 열이 이미 있습니다.');
  }
  return trimmed;
}

/** 환경별 결과 열 추가 */
export function addQaTcEnvColumn(
  doc: Y.Doc,
  input: { sheetId: string; id: string; name: string },
  origin?: unknown,
): void {
  if (
    qaTcChildren(doc, input.sheetId, QaTcItemType.column).length >=
    QA_TC_COLUMN_LIMIT
  ) {
    throw new QaTcCommandError(
      'limit',
      `열은 ${QA_TC_COLUMN_LIMIT}개까지입니다.`,
    );
  }
  const name = assertEnvName(doc, input.sheetId, input.name);
  addQaTcColumn(
    doc,
    {
      sheetId: input.sheetId,
      id: input.id,
      title: name,
      kind: QaTcColumnKind.envResult,
    },
    origin,
  );
}

/** 환경별 결과 열 이름 변경 */
export function renameQaTcEnvColumn(
  doc: Y.Doc,
  input: { sheetId: string; columnId: string; name: string },
  origin?: unknown,
): void {
  const column = findQaTcItem(doc, input.columnId, QaTcItemType.column);
  if (
    !column ||
    column.get(QaTcKey.Sheet) !== input.sheetId ||
    !isQaTcEnvColumn(column)
  ) {
    fail('환경별 결과 열을 찾을 수 없습니다.');
  }
  const name = assertEnvName(doc, input.sheetId, input.name, input.columnId);
  doc.transact(() => column.set(QaTcKey.Title, name), origin);
}

export interface QaTcUnknownCell {
  rowId: string;
  rowIndex: number;
  value: string;
}

/** 일반 열에서 결과 표기로 볼 수 없는 셀 */
export function unknownQaTcEnvCells(
  doc: Y.Doc,
  sheetId: string,
  columnId: string,
): QaTcUnknownCell[] {
  return qaTcChildren(doc, sheetId, QaTcItemType.row).flatMap((row, index) => {
    const value = qaTcCellValue(doc, row.id, columnId);
    return qaTcEnvResultValue(value) === undefined
      ? [{ rowId: row.id, rowIndex: index, value }]
      : [];
  });
}

/** 일반 열을 환경별 결과 열로 전환, 결과 표기를 저장 값으로 통일 */
export function convertQaTcColumnToEnv(
  doc: Y.Doc,
  input: { sheetId: string; columnId: string },
  origin?: unknown,
): void {
  const column = findQaTcItem(doc, input.columnId, QaTcItemType.column);
  if (!column || column.get(QaTcKey.Sheet) !== input.sheetId) {
    fail('열을 찾을 수 없습니다.');
  }
  if (isQaTcEnvColumn(column)) {
    return;
  }
  if (unknownQaTcEnvCells(doc, input.sheetId, input.columnId).length > 0) {
    fail('결과 표기로 볼 수 없는 값이 있어 전환하지 않았습니다.');
  }
  const name =
    qaTcEnvColumnName({
      label: qaTcText(column, QaTcKey.Label),
      title: qaTcText(column, QaTcKey.Title),
    }) || '환경';
  assertEnvName(doc, input.sheetId, name, input.columnId);
  doc.transact(() => {
    column.set(QaTcKey.Kind, QaTcColumnKind.envResult);
    column.set(QaTcKey.TypeName, QaTcColumnType.status);
    column.set(QaTcKey.Options, JSON.stringify(QA_TC_DEFAULT_STATUS_OPTIONS));
    if (qaTcText(column, QaTcKey.Title).trim() === '') {
      column.set(QaTcKey.Title, name);
    }
    for (const row of qaTcChildren(doc, input.sheetId, QaTcItemType.row)) {
      const key = qaTcCellKey(input.columnId);
      const value = row.item.get(key);
      if (typeof value !== 'string' || value === '') {
        continue;
      }
      const parsed = qaTcEnvResultValue(value);
      if (parsed === undefined) {
        continue;
      }
      const unified = parsed ?? '';
      if (unified !== value) {
        row.item.set(key, unified);
      }
    }
  }, origin);
}

function namedRows(doc: Y.Doc, sheetId: string): QaTcNamedRow[] {
  return qaTcChildren(doc, sheetId, QaTcItemType.row).map((row) => ({
    id: row.id,
    name: qaTcText(row.item, QaTcKey.Name),
  }));
}

function applyNumbers(
  doc: Y.Doc,
  before: readonly QaTcNamedRow[],
  sheetId: string,
): void {
  for (const [id, name] of renumberQaTcRows(before, namedRows(doc, sheetId))) {
    itemsOf(doc).get(id)?.set(QaTcKey.Name, name);
  }
}

/** 행 삭제와 번호 재배치를 한 트랜잭션으로 적용 */
export function deleteQaTcRows(
  doc: Y.Doc,
  input: { sheetId: string; rowIds: readonly string[] },
  origin?: unknown,
): void {
  const rows = input.rowIds.map((id) => {
    const row = findQaTcItem(doc, id, QaTcItemType.row);
    if (!row || row.get(QaTcKey.Sheet) !== input.sheetId) {
      return fail('항목을 찾을 수 없습니다.');
    }
    return row;
  });
  const before = namedRows(doc, input.sheetId);
  doc.transact(() => {
    for (const row of rows) {
      row.set(ItemKey.Deleted, true);
    }
    applyNumbers(doc, before, input.sheetId);
  }, origin);
}

/** 행 이동과 번호 재배치를 한 트랜잭션으로 적용, afterRowId가 null이면 맨 앞 */
export function moveQaTcRow(
  doc: Y.Doc,
  input: { sheetId: string; rowId: string; afterRowId: string | null },
  origin?: unknown,
): void {
  const row = findQaTcItem(doc, input.rowId, QaTcItemType.row);
  if (!row || row.get(QaTcKey.Sheet) !== input.sheetId) {
    fail('항목을 찾을 수 없습니다.');
  }
  const others = qaTcChildren(doc, input.sheetId, QaTcItemType.row).filter(
    (item) => item.id !== input.rowId,
  );
  let index = 0;
  if (input.afterRowId !== null) {
    const after = others.findIndex((item) => item.id === input.afterRowId);
    if (after < 0) {
      fail('기준 항목을 찾을 수 없습니다.');
    }
    index = after + 1;
  }
  const lower = others[index - 1]?.pos ?? null;
  const upper = others[index]?.pos ?? null;
  const before = namedRows(doc, input.sheetId);
  doc.transact(() => {
    row.set(ItemKey.Pos, keyAfter(lower, upper));
    applyNumbers(doc, before, input.sheetId);
  }, origin);
}

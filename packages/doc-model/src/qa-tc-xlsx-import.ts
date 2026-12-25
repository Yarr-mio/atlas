import {
  QA_TC_DEFAULT_COLUMN_TITLES,
  QA_TC_DEFAULT_ROW_COUNT,
  QA_TC_DEFAULT_SHEET_NAME,
  QaTcContent,
  QaTcSheet,
  type QaTcContent as QaTcContentValue,
  type QaTcSheet as QaTcSheetValue,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  addQaTcSheet,
  deleteQaTcItem,
  QaTcCommandError,
  QaTcTargetKind,
  setQaTcCell,
  setQaTcRowField,
} from './qa-tc-commands.ts';
import { setQaTcRowLinks } from './qa-tc-column-commands.ts';
import { projectQaTc } from './qa-tc-structure.ts';
import { checkQaTcDoc } from './qa-tc-validation.ts';
import { qaTcDocFromContent } from './qa-tc-import.ts';
import { itemsOf } from './structure.ts';

export interface QaTcImportInput {
  sheets: readonly QaTcSheetValue[];
  /** 빈 상태에서 만든 기본 시트의 제거 후보 ID */
  defaultSheetId?: string | null;
}

const LIMIT_MESSAGE = '가져올 내용이 상한을 넘어 적용하지 않았습니다.';

function isBlankDefault(sheet: QaTcSheetValue): boolean {
  const titles = sheet.columns.map((column) => column.title);
  return (
    sheet.name === QA_TC_DEFAULT_SHEET_NAME &&
    titles.join('\n') === QA_TC_DEFAULT_COLUMN_TITLES.join('\n') &&
    sheet.columns.every((column) => column.label === '') &&
    sheet.rows.length === QA_TC_DEFAULT_ROW_COUNT &&
    sheet.rows.every(
      (row) =>
        row.name === '' &&
        row.result === null &&
        row.note === '' &&
        row.blocker !== true &&
        Object.values(row.cells).every((value) => value === ''),
    )
  );
}

/** 제거할 기본 시트 ID, 내용이 바뀌었으면 null */
export function qaTcRemovableDefaultSheet(
  content: QaTcContentValue,
  defaultSheetId: string | null | undefined,
): string | null {
  const sheet = content.sheets.find((item) => item.id === defaultSheetId);
  return sheet && isBlankDefault(sheet) ? sheet.id : null;
}

function nextContent(
  current: QaTcContentValue,
  sheets: readonly QaTcSheetValue[],
  removed: string | null,
): QaTcContentValue {
  return {
    sheets: [
      ...current.sheets.filter((sheet) => sheet.id !== removed),
      ...sheets,
    ],
  };
}

function checkImport(
  doc: Y.Doc,
  current: QaTcContentValue,
  input: QaTcImportInput,
  removed: string | null,
): void {
  for (const sheet of input.sheets) {
    const columns = new Set(sheet.columns.map((column) => column.id));
    const unknown = sheet.rows.some((row) =>
      Object.keys(row.cells).some((columnId) => !columns.has(columnId)),
    );
    if (!QaTcSheet.safeParse(sheet).success || unknown) {
      throw new QaTcCommandError('limit', LIMIT_MESSAGE);
    }
  }
  const next = nextContent(current, input.sheets, removed);
  if (!QaTcContent.safeParse(next).success) {
    throw new QaTcCommandError('limit', LIMIT_MESSAGE);
  }
  const check = checkQaTcDoc(qaTcDocFromContent(next));
  if (!check.ok) {
    throw new QaTcCommandError(check.reason ?? 'invalid', LIMIT_MESSAGE);
  }
  const used = new Set(itemsOf(doc).keys());
  for (const sheet of input.sheets) {
    for (const id of [
      sheet.id,
      ...sheet.columns.map((column) => column.id),
      ...sheet.rows.map((row) => row.id),
    ]) {
      if (used.has(id)) {
        throw new QaTcCommandError('invalid', '항목 ID가 중복되었습니다.');
      }
      used.add(id);
    }
  }
}

function writeSheet(doc: Y.Doc, sheet: QaTcSheetValue, origin?: unknown): void {
  addQaTcSheet(
    doc,
    {
      sheetId: sheet.id,
      name: sheet.name,
      columns: sheet.columns,
      rows: sheet.rows.map((row) => ({ id: row.id, name: row.name })),
    },
    origin,
  );
  for (const row of sheet.rows) {
    const target = { sheetId: sheet.id, rowId: row.id };
    if (row.result !== null) {
      setQaTcRowField(
        doc,
        { ...target, field: 'result', value: row.result },
        origin,
      );
    }
    if (row.note !== '') {
      setQaTcRowField(
        doc,
        { ...target, field: 'note', value: row.note },
        origin,
      );
    }
    if (row.links && row.links.length > 0) {
      setQaTcRowLinks(
        doc,
        { sheetId: sheet.id, rowId: row.id, links: row.links },
        origin,
      );
    }
    for (const [columnId, value] of Object.entries(row.cells)) {
      if (value !== '') {
        setQaTcCell(doc, { ...target, columnId, value }, origin);
      }
    }
  }
}

/** xlsx에서 읽은 시트들을 한 트랜잭션으로 기존 시트 뒤에 추가 */
export function importQaTcSheets(
  doc: Y.Doc,
  input: QaTcImportInput,
  origin?: unknown,
): string[] {
  if (input.sheets.length === 0) {
    throw new QaTcCommandError('invalid', '가져올 시트가 없습니다.');
  }
  const current = projectQaTc(doc);
  const removed = qaTcRemovableDefaultSheet(current, input.defaultSheetId);
  checkImport(doc, current, input, removed);
  doc.transact(() => {
    for (const sheet of input.sheets) {
      writeSheet(doc, sheet, origin);
    }
    if (removed) {
      deleteQaTcItem(
        doc,
        { sheetId: removed, itemId: removed, type: QaTcTargetKind.sheet },
        origin,
      );
    }
  }, origin);
  return input.sheets.map((sheet) => sheet.id);
}

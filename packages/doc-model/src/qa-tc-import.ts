import {
  QA_TC_DEFAULT_COLUMN_TITLES,
  QA_TC_DEFAULT_ROW_COUNT,
  QA_TC_DEFAULT_SHEET_NAME,
  QaTcContent,
  type QaTcContent as QaTcContentValue,
} from '@polaris/schema';
import * as Y from 'yjs';
import { addQaTcSheet } from './qa-tc-commands.ts';
import {
  setQaTcColumnOptions,
  setQaTcRowBlocker,
  setQaTcRowLinks,
} from './qa-tc-column-commands.ts';
import { initializeQaTcDoc, qaTcCellKey, QaTcKey } from './qa-tc-structure.ts';
import { itemsOf } from './structure.ts';

function randomUUID(): string {
  return crypto.randomUUID();
}

export function defaultQaTcContent(): QaTcContentValue {
  return {
    sheets: [
      {
        id: randomUUID(),
        name: QA_TC_DEFAULT_SHEET_NAME,
        columns: QA_TC_DEFAULT_COLUMN_TITLES.map((title) => ({
          id: randomUUID(),
          label: '',
          title,
          type: 'text' as const,
        })),
        rows: Array.from({ length: QA_TC_DEFAULT_ROW_COUNT }, () => ({
          id: randomUUID(),
          name: '',
          result: null,
          note: '',
          cells: {},
        })),
      },
    ],
  };
}

function restoreSheet(
  doc: Y.Doc,
  sheet: QaTcContentValue['sheets'][number],
  origin?: unknown,
): void {
  for (const column of sheet.columns) {
    if (column.options && column.options.length > 0) {
      setQaTcColumnOptions(
        doc,
        {
          sheetId: sheet.id,
          columnId: column.id,
          options: column.options,
        },
        origin,
      );
    }
  }
  for (const row of sheet.rows) {
    restoreRow(doc, sheet.id, row, origin);
  }
}

function restoreRow(
  doc: Y.Doc,
  sheetId: string,
  row: QaTcContentValue['sheets'][number]['rows'][number],
  origin?: unknown,
): void {
  const item = itemsOf(doc).get(row.id);
  if (!item) {
    return;
  }
  doc.transact(() => {
    item.set(QaTcKey.Result, row.result);
    item.set(QaTcKey.Note, row.note);
    for (const [columnId, value] of Object.entries(row.cells)) {
      item.set(qaTcCellKey(columnId), value);
    }
  }, origin);
  if (row.links && row.links.length > 0) {
    setQaTcRowLinks(doc, { sheetId, rowId: row.id, links: row.links }, origin);
  }
  if (row.blocker) {
    setQaTcRowBlocker(doc, { sheetId, rowId: row.id, blocker: true }, origin);
  }
}

/** 기존 JSON 내용을 TC Y.Doc으로 변환 */
export function qaTcDocFromContent(
  content: QaTcContentValue,
  origin?: unknown,
): Y.Doc {
  const checked = QaTcContent.parse(content);
  const doc = new Y.Doc();
  initializeQaTcDoc(doc, origin);
  let previous: string | undefined;
  for (const sheet of checked.sheets) {
    addQaTcSheet(
      doc,
      {
        sheetId: sheet.id,
        name: sheet.name,
        columns: sheet.columns,
        rows: sheet.rows,
        afterSheetId: previous,
      },
      origin,
    );
    previous = sheet.id;
    restoreSheet(doc, sheet, origin);
  }
  return doc;
}

export function encodeQaTcDoc(doc: Y.Doc): Uint8Array {
  return Y.encodeStateAsUpdate(doc);
}

export function qaTcDocFromState(state: Uint8Array): Y.Doc {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  return doc;
}

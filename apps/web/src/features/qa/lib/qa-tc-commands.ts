import {
  addQaTcColumn,
  addQaTcRow,
  addQaTcSheet,
  deleteQaTcItem,
  QaTcCommandError,
  setQaTcCell,
  setQaTcNamedField,
  setQaTcRowField,
  type QaTcTargetKind,
} from '@polaris/doc-model';
import type { QaTcContent, QaTcResult } from '@polaris/schema';
import type * as Y from 'yjs';
import { newQaTcSheetInput, nextSheetName } from '@/features/qa/lib/qa-tc-view';

export interface QaTcActions {
  addSheet: (content: QaTcContent) => string | null;
  addRow: (sheetId: string) => void;
  addColumn: (sheetId: string) => void;
  remove: (
    sheetId: string,
    itemId: string,
    type: keyof typeof QaTcTargetKind,
  ) => void;
  setCell: (
    sheetId: string,
    rowId: string,
    columnId: string,
    value: string,
  ) => void;
  setRowField: (
    sheetId: string,
    rowId: string,
    field: 'name' | 'note',
    value: string,
  ) => void;
  setResult: (
    sheetId: string,
    rowId: string,
    result: QaTcResult | null,
  ) => void;
  renameSheet: (sheetId: string, value: string) => void;
  setColumn: (
    sheetId: string,
    columnId: string,
    field: 'label' | 'title',
    value: string,
  ) => void;
}

function run(action: () => void, onError: (message: string) => void): void {
  try {
    action();
  } catch (error) {
    if (error instanceof QaTcCommandError) {
      onError(error.message);
      return;
    }
    throw error;
  }
}

/** 화면 동작을 doc-model 명령으로 연결 */
export function qaTcActions(
  doc: Y.Doc,
  onError: (message: string) => void,
): QaTcActions {
  return {
    addSheet: (content) => {
      const input = newQaTcSheetInput(nextSheetName(content));
      let added = false;
      run(() => {
        addQaTcSheet(doc, input);
        added = true;
      }, onError);
      return added ? input.sheetId : null;
    },
    addRow: (sheetId) =>
      run(() => addQaTcRow(doc, { sheetId, id: crypto.randomUUID() }), onError),
    addColumn: (sheetId) =>
      run(
        () => addQaTcColumn(doc, { sheetId, id: crypto.randomUUID() }),
        onError,
      ),
    remove: (sheetId, itemId, type) =>
      run(() => deleteQaTcItem(doc, { sheetId, itemId, type }), onError),
    setCell: (sheetId, rowId, columnId, value) =>
      setQaTcCell(doc, { sheetId, rowId, columnId, value }),
    setRowField: (sheetId, rowId, field, value) =>
      setQaTcRowField(doc, { sheetId, rowId, field, value }),
    setResult: (sheetId, rowId, result) =>
      setQaTcRowField(doc, { sheetId, rowId, field: 'result', value: result }),
    renameSheet: (sheetId, value) =>
      setQaTcNamedField(doc, {
        sheetId,
        itemId: sheetId,
        type: 'sheet',
        field: 'name',
        value,
      }),
    setColumn: (sheetId, columnId, field, value) =>
      setQaTcNamedField(doc, {
        sheetId,
        itemId: columnId,
        type: 'column',
        field,
        value,
      }),
  };
}

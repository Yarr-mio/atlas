import {
  addQaTcColumn,
  addQaTcRow,
  addQaTcSheet,
  importQaTcSheets,
  QaTcCommandError,
  setQaTcCell,
  setQaTcColumnOptions,
  setQaTcColumnType,
  setQaTcNamedField,
  setQaTcRowBlocker,
  setQaTcRowField,
  setQaTcRowLinks,
} from '@polaris/doc-model';
import type {
  QaTcColumnType,
  QaTcContent,
  QaTcOption,
  QaTcResult,
  QaTcRowLink,
  QaTcSheet,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  qaTcEnvActions,
  type QaTcEnvActions,
} from '@/features/qa/lib/qa-tc-env-actions';
import type { QaTcPastePlan } from '@/features/qa/lib/qa-tc-clipboard';
import { QaTcColumnKind } from '@/features/qa/lib/qa-tc-selection-range';
import { newQaTcSheetInput, nextSheetName } from '@/features/qa/lib/qa-tc-view';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

export interface QaTcActions extends QaTcEnvActions {
  applyPlan: (sheetId: string, plan: QaTcPastePlan) => void;
  importSheets: (
    sheets: readonly QaTcSheet[],
    defaultSheetId: string | null,
  ) => { firstId: string | null; error: string | null };
  addSheet: (content: QaTcContent) => string | null;
  addRow: (sheetId: string) => void;
  addColumn: (sheetId: string) => void;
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
  setColumnType: (
    sheetId: string,
    columnId: string,
    columnType: QaTcColumnType,
  ) => void;
  setColumnOptions: (
    sheetId: string,
    columnId: string,
    options: readonly QaTcOption[],
  ) => void;
  setRowLinks: (
    sheetId: string,
    rowId: string,
    links: readonly QaTcRowLink[],
  ) => void;
  setRowBlocker: (sheetId: string, rowId: string, blocker: boolean) => void;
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

function writePlanValue(
  doc: Y.Doc,
  sheetId: string,
  write: QaTcPastePlan['writes'][number],
  origin: UndoOrigin | undefined,
) {
  const { rowId, column, value } = write;
  if (
    (column.kind === QaTcColumnKind.cell ||
      column.kind === QaTcColumnKind.envResult) &&
    column.columnId
  ) {
    setQaTcCell(
      doc,
      { sheetId, rowId, columnId: column.columnId, value: String(value ?? '') },
      origin,
    );
    return;
  }
  const field =
    column.kind === QaTcColumnKind.cell ||
    column.kind === QaTcColumnKind.envResult
      ? QaTcColumnKind.note
      : column.kind;
  setQaTcRowField(
    doc,
    {
      sheetId,
      rowId,
      field,
      value: field === QaTcColumnKind.result ? value : String(value ?? ''),
    },
    origin,
  );
}

/** 일괄 변경을 실행 취소 한 단계로 적용 */
function applyPlan(
  doc: Y.Doc,
  target: { sheetId: string; plan: QaTcPastePlan },
  origin: UndoOrigin | undefined,
  onError: (message: string) => void,
) {
  const { sheetId, plan } = target;
  const write = () => {
    for (const id of plan.addedRows) {
      addQaTcRow(doc, { sheetId, id }, origin);
    }
    for (const item of plan.writes) {
      writePlanValue(doc, sheetId, item, origin);
    }
  };
  run(() => (origin ? asUndoStep(origin, write) : write()), onError);
}

/** xlsx 시트를 실행 취소 한 단계로 추가 */
function importSheets(
  doc: Y.Doc,
  input: { sheets: readonly QaTcSheet[]; defaultSheetId: string | null },
  origin: UndoOrigin | undefined,
): { firstId: string | null; error: string | null } {
  let firstId: string | null = null;
  let error: string | null = null;
  const write = () => {
    firstId = importQaTcSheets(doc, input, origin)[0] ?? null;
  };
  try {
    if (origin) {
      asUndoStep(origin, write);
    } else {
      write();
    }
  } catch (caught) {
    if (!(caught instanceof QaTcCommandError)) {
      throw caught;
    }
    error = caught.message;
  }
  return { firstId, error };
}

/** 화면 동작을 doc-model 명령으로 연결 */
export function qaTcActions(
  doc: Y.Doc,
  onError: (message: string) => void,
  origin?: UndoOrigin,
): QaTcActions {
  return {
    applyPlan: (sheetId, plan) =>
      applyPlan(doc, { sheetId, plan }, origin, onError),
    importSheets: (sheets, defaultSheetId) =>
      importSheets(doc, { sheets, defaultSheetId }, origin),
    addSheet: (content) => {
      const input = newQaTcSheetInput(nextSheetName(content));
      let added = false;
      run(() => {
        addQaTcSheet(doc, input, origin);
        added = true;
      }, onError);
      return added ? input.sheetId : null;
    },
    addRow: (sheetId) =>
      run(
        () => addQaTcRow(doc, { sheetId, id: crypto.randomUUID() }, origin),
        onError,
      ),
    addColumn: (sheetId) =>
      run(
        () => addQaTcColumn(doc, { sheetId, id: crypto.randomUUID() }, origin),
        onError,
      ),
    ...qaTcEnvActions(doc, onError, origin),
    setCell: (sheetId, rowId, columnId, value) =>
      setQaTcCell(doc, { sheetId, rowId, columnId, value }, origin),
    setRowField: (sheetId, rowId, field, value) =>
      setQaTcRowField(doc, { sheetId, rowId, field, value }, origin),
    setResult: (sheetId, rowId, result) =>
      setQaTcRowField(
        doc,
        { sheetId, rowId, field: 'result', value: result },
        origin,
      ),
    renameSheet: (sheetId, value) =>
      setQaTcNamedField(
        doc,
        { sheetId, itemId: sheetId, type: 'sheet', field: 'name', value },
        origin,
      ),
    setColumn: (sheetId, columnId, field, value) =>
      setQaTcNamedField(
        doc,
        { sheetId, itemId: columnId, type: 'column', field, value },
        origin,
      ),
    ...columnExtras(doc, onError, origin),
  };
}

function columnExtras(
  doc: Y.Doc,
  onError: (message: string) => void,
  origin?: UndoOrigin,
): Pick<
  QaTcActions,
  'setColumnType' | 'setColumnOptions' | 'setRowLinks' | 'setRowBlocker'
> {
  return {
    setColumnType: (sheetId, columnId, columnType) =>
      run(
        () => setQaTcColumnType(doc, { sheetId, columnId, columnType }, origin),
        onError,
      ),
    setColumnOptions: (sheetId, columnId, options) =>
      run(
        () => setQaTcColumnOptions(doc, { sheetId, columnId, options }, origin),
        onError,
      ),
    setRowLinks: (sheetId, rowId, links) =>
      run(
        () => setQaTcRowLinks(doc, { sheetId, rowId, links }, origin),
        onError,
      ),
    setRowBlocker: (sheetId, rowId, blocker) =>
      run(
        () => setQaTcRowBlocker(doc, { sheetId, rowId, blocker }, origin),
        onError,
      ),
  };
}

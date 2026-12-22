import {
  addQaTcEnvColumn,
  convertQaTcColumnToEnv,
  deleteQaTcItem,
  deleteQaTcRows,
  moveQaTcRow,
  projectQaTc,
  QaTcCommandError,
  QaTcTargetKind,
  renameQaTcEnvColumn,
  unknownQaTcEnvCells,
} from '@polaris/doc-model';
import type * as Y from 'yjs';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

type ErrorHandler = (message: string) => void;

function run(action: () => void, onError: ErrorHandler): void {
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

function step(origin: UndoOrigin | undefined, write: () => void): void {
  if (origin) {
    asUndoStep(origin, write);
  } else {
    write();
  }
}

function conversionProblem(
  doc: Y.Doc,
  sheetId: string,
  columnId: string,
): string | null {
  const unknown = unknownQaTcEnvCells(doc, sheetId, columnId);
  const sheet = projectQaTc(doc).sheets.find((item) => item.id === sheetId);
  const columnIndex =
    sheet?.columns.findIndex((column) => column.id === columnId) ?? -1;
  const column = sheet?.columns[columnIndex];
  if (unknown.length === 0 || !column) {
    return null;
  }
  const title = column.title || column.label || `열 ${columnIndex + 1}`;
  const places = unknown
    .map((cell) => `${cell.rowIndex + 1}행 "${cell.value}"`)
    .join(', ');
  return `${sheet?.name ?? ''} 시트 ${title} 열의 ${places}은 결과 표기가 아니라 전환하지 않았습니다.`;
}

export interface QaTcEnvActions {
  remove: (
    sheetId: string,
    itemId: string,
    type: keyof typeof QaTcTargetKind,
  ) => void;
  addEnvColumn: (sheetId: string, name: string) => void;
  renameEnvColumn: (sheetId: string, columnId: string, name: string) => void;
  convertColumn: (sheetId: string, columnId: string) => string | null;
  moveRow: (sheetId: string, rowId: string, afterRowId: string | null) => void;
}

/** 환경별 결과 열과 행 삭제, 행 이동 동작 */
export function qaTcEnvActions(
  doc: Y.Doc,
  onError: ErrorHandler,
  origin?: UndoOrigin,
): QaTcEnvActions {
  return {
    remove: (sheetId, itemId, type) =>
      run(
        () =>
          step(origin, () => {
            if (type === QaTcTargetKind.row) {
              deleteQaTcRows(doc, { sheetId, rowIds: [itemId] }, origin);
            } else {
              deleteQaTcItem(doc, { sheetId, itemId, type }, origin);
            }
          }),
        onError,
      ),
    addEnvColumn: (sheetId, name) =>
      run(
        () =>
          addQaTcEnvColumn(
            doc,
            { sheetId, id: crypto.randomUUID(), name },
            origin,
          ),
        onError,
      ),
    renameEnvColumn: (sheetId, columnId, name) =>
      run(
        () => renameQaTcEnvColumn(doc, { sheetId, columnId, name }, origin),
        onError,
      ),
    convertColumn: (sheetId, columnId) => {
      const problem = conversionProblem(doc, sheetId, columnId);
      if (problem) {
        return problem;
      }
      let error: string | null = null;
      run(
        () => convertQaTcColumnToEnv(doc, { sheetId, columnId }, origin),
        (message) => {
          error = message;
        },
      );
      return error;
    },
    moveRow: (sheetId, rowId, afterRowId) =>
      run(
        () =>
          step(origin, () =>
            moveQaTcRow(doc, { sheetId, rowId, afterRowId }, origin),
          ),
        onError,
      ),
  };
}

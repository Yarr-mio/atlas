import {
  QA_TC_ROW_LIMIT,
  qaTcEnvResultValue,
  type QaTcSheet,
} from '@polaris/schema';
import {
  cellText,
  emptyPastePlan,
  parseResultText,
  type QaTcPastePlan,
} from '@/features/qa/lib/qa-tc-clipboard';
import {
  gridColumns,
  incrementedName,
  QaTcColumnKind,
  rangeBounds,
  type QaTcGridColumn,
  type QaTcRange,
} from '@/features/qa/lib/qa-tc-selection-range';
import { QA_TC_RESULT_EMPTY_LABEL } from '@/features/qa/lib/qa-tc-view';
import { mentionPlainText } from '@/features/qa/lib/qa-tc-mention';

const DUPLICATE_LIMIT = '복제할 내용이 상한을 넘어 적용하지 않았습니다.';

export interface QaTcDuplicatePlan extends QaTcPastePlan {
  selection: QaTcRange | null;
}

function hasValue(
  sheet: QaTcSheet,
  columns: readonly QaTcGridColumn[],
  row: number,
  col: number,
): boolean {
  const text = cellText(sheet, columns, { row, col });
  if (
    columns[col]?.kind === QaTcColumnKind.result ||
    columns[col]?.kind === QaTcColumnKind.envResult
  ) {
    return text !== '' && text !== QA_TC_RESULT_EMPTY_LABEL;
  }
  return text !== '';
}

function fillOnlyFirstRow(
  sheet: QaTcSheet,
  columns: readonly QaTcGridColumn[],
  range: QaTcRange,
): boolean {
  const bounds = rangeBounds(range);
  if (bounds.bottom === bounds.top) {
    return false;
  }
  let firstHasValue = false;
  for (let col = bounds.left; col <= bounds.right; col += 1) {
    firstHasValue ||= hasValue(sheet, columns, bounds.top, col);
    for (let row = bounds.top + 1; row <= bounds.bottom; row += 1) {
      if (hasValue(sheet, columns, row, col)) {
        return false;
      }
    }
  }
  return firstHasValue;
}

function lastValueRow(
  sheet: QaTcSheet,
  columns: readonly QaTcGridColumn[],
  left: number,
  right: number,
): number {
  for (let row = sheet.rows.length - 1; row >= 0; row -= 1) {
    for (let col = left; col <= right; col += 1) {
      if (hasValue(sheet, columns, row, col)) {
        return row;
      }
    }
  }
  return -1;
}

function trailingNumber(name: string): number | null {
  const match = /(\d+)$/u.exec(name);
  return match ? Number(match[1]) : null;
}

function lastNameNumber(sheet: QaTcSheet): number {
  return sheet.rows.reduce(
    (max, row) => Math.max(max, trailingNumber(row.name) ?? 0),
    0,
  );
}

function duplicateName(source: string, sequence: { next: number }): string {
  const number = trailingNumber(source);
  if (number === null || source === '') {
    return source;
  }
  const value = incrementedName(source, sequence.next - number);
  sequence.next += 1;
  return value;
}

function appendRows(
  sheet: QaTcSheet,
  lastRow: number,
  plan: QaTcDuplicatePlan,
  newId: () => string,
): string[] {
  const ids = sheet.rows.map((row) => row.id);
  if (lastRow >= QA_TC_ROW_LIMIT) {
    plan.error = DUPLICATE_LIMIT;
    return ids;
  }
  for (let index = ids.length; index <= lastRow; index += 1) {
    const id = newId();
    ids.push(id);
    plan.addedRows.push(id);
  }
  return ids;
}

function copyValue(
  source: string,
  column: QaTcGridColumn,
  sequence: { next: number },
): string {
  return column.kind === QaTcColumnKind.name
    ? duplicateName(source, sequence)
    : source;
}

function writeBlock(input: {
  sheet: QaTcSheet;
  range: QaTcRange;
  start: number;
  plan: QaTcDuplicatePlan;
  ids: string[];
}) {
  const { sheet, range, start, plan, ids } = input;
  const columns = gridColumns(sheet);
  const bounds = rangeBounds(range);
  const sequence = { next: lastNameNumber(sheet) + 1 };
  for (let row = bounds.top; row <= bounds.bottom; row += 1) {
    const target = start + row - bounds.top;
    const rowId = ids[target];
    for (let col = bounds.left; col <= bounds.right && rowId; col += 1) {
      const column = columns[col];
      if (!column) {
        continue;
      }
      const source = cellText(sheet, columns, { row, col });
      const value = copyValue(source, column, sequence);
      plan.writes.push({ rowId, column, value: storedValue(column, value) });
    }
  }
}

function storedValue(column: QaTcGridColumn, value: string): string | null {
  if (column.kind === QaTcColumnKind.result) {
    return parseResultText(value).value;
  }
  if (column.kind === QaTcColumnKind.envResult) {
    const parsed = qaTcEnvResultValue(value);
    return parsed === undefined ? value : (parsed ?? '');
  }
  if (
    column.kind !== QaTcColumnKind.cell &&
    column.kind !== QaTcColumnKind.note
  ) {
    return mentionPlainText(value);
  }
  return value;
}

/** 선택 범위 첫 행을 아래 선택 칸에 채우기 */
export function planFillSelection(
  sheet: QaTcSheet,
  range: QaTcRange,
): QaTcDuplicatePlan {
  const plan: QaTcDuplicatePlan = { ...emptyPastePlan(), selection: range };
  const columns = gridColumns(sheet);
  const bounds = rangeBounds(range);
  const sequence = { next: lastNameNumber(sheet) + 1 };
  for (let col = bounds.left; col <= bounds.right; col += 1) {
    const column = columns[col];
    const source = cellText(sheet, columns, { row: bounds.top, col });
    for (let row = bounds.top + 1; row <= bounds.bottom && column; row += 1) {
      const rowId = sheet.rows[row]?.id;
      if (!rowId) {
        continue;
      }
      const value =
        column.kind === QaTcColumnKind.name
          ? duplicateName(source, sequence)
          : source;
      plan.writes.push({ rowId, column, value: storedValue(column, value) });
    }
  }
  return plan;
}

/** 선택 칸을 열의 마지막 값 아래로 복제 */
export function planDuplicate(
  sheet: QaTcSheet,
  range: QaTcRange,
  newId: () => string,
): QaTcDuplicatePlan {
  if (fillOnlyFirstRow(sheet, gridColumns(sheet), range)) {
    return planFillSelection(sheet, range);
  }
  const plan: QaTcDuplicatePlan = { ...emptyPastePlan(), selection: null };
  const columns = gridColumns(sheet);
  const bounds = rangeBounds(range);
  let selectedValue = false;
  for (let row = bounds.top; row <= bounds.bottom; row += 1) {
    for (let col = bounds.left; col <= bounds.right; col += 1) {
      selectedValue ||= hasValue(sheet, columns, row, col);
    }
  }
  if (!selectedValue) {
    return plan;
  }
  const height = bounds.bottom - bounds.top + 1;
  const start = lastValueRow(sheet, columns, bounds.left, bounds.right) + 1;
  const ids = appendRows(sheet, start + height - 1, plan, newId);
  if (plan.error) {
    return plan;
  }
  writeBlock({ sheet, range, start, plan, ids });
  plan.selection = {
    anchor: { row: start, col: bounds.left },
    focus: { row: start + height - 1, col: bounds.right },
  };
  return plan;
}

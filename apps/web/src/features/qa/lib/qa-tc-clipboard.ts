import {
  QA_TC_CONTENT_MAX_BYTES,
  QA_TC_ROW_LIMIT,
  QaTcContent,
  qaTcEnvResultValue,
  type QaTcContent as QaTcContentValue,
  type QaTcResult,
  type QaTcSheet,
} from '@polaris/schema';
import {
  gridColumns,
  QaTcColumnKind,
  rangeBounds,
  incrementedName,
  rangePoints,
  type QaTcGridColumn,
  type QaTcPoint,
  type QaTcRange,
} from '@/features/qa/lib/qa-tc-selection-range';
import {
  QA_TC_RESULT_EMPTY_LABEL,
  QA_TC_RESULT_LABEL,
} from '@/features/qa/lib/qa-tc-view';

export interface QaTcWrite {
  rowId: string;
  column: QaTcGridColumn;
  value: string | null;
}

export interface QaTcPastePlan {
  writes: QaTcWrite[];
  addedRows: string[];
  skippedResults: number;
  skippedColumns: number;
  error: string | null;
  selection?: QaTcRange | null;
}

import { parseTsv, toTsv } from '@/features/qa/lib/qa-tc-tsv';

const LIMIT_MESSAGE = '붙여넣을 내용이 상한을 넘어 적용하지 않았습니다.';
const Kind = QaTcColumnKind;

export function resultText(value: QaTcResult | null): string {
  return value === null ? QA_TC_RESULT_EMPTY_LABEL : QA_TC_RESULT_LABEL[value];
}

const RESULT_BY_TEXT: Record<string, QaTcResult | null> = {
  [QA_TC_RESULT_EMPTY_LABEL]: null,
  [QA_TC_RESULT_LABEL.pass]: 'pass',
  [QA_TC_RESULT_LABEL.fail]: 'fail',
  [QA_TC_RESULT_LABEL.in_progress]: 'in_progress',
};

export function parseResultText(text: string): {
  ok: boolean;
  value: QaTcResult | null;
} {
  const trimmed = text.trim();
  if (trimmed === '') {
    return { ok: true, value: null };
  }
  if (Object.hasOwn(RESULT_BY_TEXT, trimmed)) {
    return { ok: true, value: RESULT_BY_TEXT[trimmed] ?? null };
  }
  return { ok: false, value: null };
}

function envCellText(value: string): string {
  const parsed = qaTcEnvResultValue(value);
  return parsed === undefined ? value : resultText(parsed);
}

export function cellText(
  sheet: QaTcSheet,
  columns: readonly QaTcGridColumn[],
  point: QaTcPoint,
): string {
  const row = sheet.rows[point.row];
  const column = columns[point.col];
  if (!row || !column) {
    return '';
  }
  const fixed: Partial<Record<QaTcGridColumn['kind'], string>> = {
    [Kind.name]: row.name,
    [Kind.result]: resultText(row.result),
    [Kind.envResult]: envCellText(row.cells[column.columnId ?? ''] ?? ''),
    [Kind.note]: row.note,
  };
  const text = fixed[column.kind];
  if (text !== undefined) {
    return text;
  }
  return row.cells[column.columnId ?? ''] ?? '';
}

export function copyRange(sheet: QaTcSheet, range: QaTcRange): string {
  const columns = gridColumns(sheet);
  const bounds = rangeBounds(range);
  const rows: string[][] = [];
  for (let row = bounds.top; row <= bounds.bottom; row += 1) {
    const values: string[] = [];
    for (let col = bounds.left; col <= bounds.right; col += 1) {
      values.push(cellText(sheet, columns, { row, col }));
    }
    rows.push(values);
  }
  return toTsv(rows);
}

function targetsFor(
  matrix: string[][],
  range: QaTcRange,
): { point: QaTcPoint; value: string }[] {
  const bounds = rangeBounds(range);
  const single = matrix.length === 1 && matrix[0]?.length === 1;
  if (single) {
    return rangePoints(range).map((point) => ({
      point,
      value: matrix[0]?.[0] ?? '',
    }));
  }
  return matrix.flatMap((line, rowOffset) =>
    line.map((value, colOffset) => ({
      point: { row: bounds.top + rowOffset, col: bounds.left + colOffset },
      value,
    })),
  );
}

function contentBytes(content: QaTcContentValue): number {
  return new TextEncoder().encode(JSON.stringify(content)).length;
}

export function contentProblem(content: QaTcContentValue): string | null {
  const checked = QaTcContent.safeParse(content);
  if (!checked.success || contentBytes(content) > QA_TC_CONTENT_MAX_BYTES) {
    return LIMIT_MESSAGE;
  }
  if (content.sheets.some((sheet) => sheet.rows.length > QA_TC_ROW_LIMIT)) {
    return LIMIT_MESSAGE;
  }
  return null;
}

export function emptyPastePlan(): QaTcPastePlan {
  return {
    writes: [],
    addedRows: [],
    skippedResults: 0,
    skippedColumns: 0,
    error: null,
  };
}

function writeFor(
  column: QaTcGridColumn,
  rowId: string,
  value: string,
  plan: QaTcPastePlan,
) {
  if (column.kind === Kind.envResult) {
    const parsed = qaTcEnvResultValue(value);
    if (parsed === undefined) {
      plan.skippedResults += 1;
    } else {
      plan.writes.push({ rowId, column, value: parsed ?? '' });
    }
    return;
  }
  if (column.kind !== Kind.result) {
    plan.writes.push({ rowId, column, value });
    return;
  }
  const parsed = parseResultText(value);
  if (parsed.ok) {
    plan.writes.push({ rowId, column, value: parsed.value });
  } else {
    plan.skippedResults += 1;
  }
}

/** 붙여넣기 대상과 추가 행 계산 */
export function planPaste(
  sheet: QaTcSheet,
  range: QaTcRange,
  text: string,
  newId: () => string,
): QaTcPastePlan {
  const plan = emptyPastePlan();
  const columns = gridColumns(sheet);
  const targets = targetsFor(parseTsv(text), range);
  const lastRow = Math.max(...targets.map((target) => target.point.row), 0);
  if (lastRow >= QA_TC_ROW_LIMIT) {
    plan.error = LIMIT_MESSAGE;
    return plan;
  }
  const ids = sheet.rows.map((row) => row.id);
  for (let index = ids.length; index <= lastRow; index += 1) {
    const id = newId();
    ids.push(id);
    plan.addedRows.push(id);
  }
  for (const target of targets) {
    const column = columns[target.point.col];
    const rowId = ids[target.point.row];
    if (!column) {
      plan.skippedColumns += 1;
    } else if (rowId) {
      writeFor(column, rowId, target.value, plan);
    }
  }
  return plan;
}

/** 선택 범위 첫 행을 아래로 복제 */
export function planFillDown(
  sheet: QaTcSheet,
  range: QaTcRange,
): QaTcPastePlan {
  const plan = emptyPastePlan();
  const columns = gridColumns(sheet);
  const bounds = rangeBounds(range);
  for (let col = bounds.left; col <= bounds.right; col += 1) {
    const column = columns[col];
    const source = cellText(sheet, columns, { row: bounds.top, col });
    for (let row = bounds.top + 1; row <= bounds.bottom && column; row += 1) {
      const rowId = sheet.rows[row]?.id;
      if (!rowId) {
        continue;
      }
      const value =
        column.kind === Kind.name
          ? incrementedName(source, row - bounds.top)
          : source;
      writeFor(column, rowId, value, plan);
    }
  }
  return plan;
}

export function planClear(sheet: QaTcSheet, range: QaTcRange): QaTcPastePlan {
  const plan = emptyPastePlan();
  const columns = gridColumns(sheet);
  for (const point of rangePoints(range)) {
    const column = columns[point.col];
    const rowId = sheet.rows[point.row]?.id;
    if (column && rowId) {
      plan.writes.push({
        rowId,
        column,
        value: column.kind === Kind.result ? null : '',
      });
    }
  }
  return plan;
}

function applyWrite(sheet: QaTcSheet, write: QaTcWrite) {
  const row = sheet.rows.find((item) => item.id === write.rowId);
  if (!row) {
    return;
  }
  const { kind, columnId } = write.column;
  if (kind === Kind.name) {
    row.name = String(write.value ?? '');
  } else if (kind === Kind.note) {
    row.note = String(write.value ?? '');
  } else if (kind === Kind.result) {
    row.result = write.value as QaTcResult | null;
  } else if (columnId) {
    row.cells[columnId] = String(write.value ?? '');
  }
}

/** 변경을 적용한 내용의 상한 검사 */
export function previewProblem(
  content: QaTcContentValue,
  sheetId: string,
  plan: QaTcPastePlan,
): string | null {
  const copy = structuredClone(content);
  const sheet = copy.sheets.find((item) => item.id === sheetId);
  if (!sheet) {
    return null;
  }
  for (const id of plan.addedRows) {
    sheet.rows.push({ id, name: '', result: null, note: '', cells: {} });
  }
  for (const write of plan.writes) {
    applyWrite(sheet, write);
  }
  return contentProblem(copy);
}

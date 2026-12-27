import {
  QA_TC_STATUS_TODO,
  QaBlockerState,
  QaTcColumnKind,
  QaTcColumnType,
  QaTcResult,
  qaTcEnvResultValue,
  type QaTcColumn,
  type QaTcRow,
} from '@polaris/schema';
import { qaTcColumnTypeOf } from './qa-tc-upgrade.ts';

const { pass: PASS, fail: FAIL, in_progress: IN_PROGRESS } = QaTcResult.enum;

function statusResult(column: QaTcColumn, value: string): QaTcResult | null {
  if (value === '' || value === QA_TC_STATUS_TODO) {
    return null;
  }
  const stored = QaTcResult.safeParse(value);
  if (stored.success) {
    return stored.data;
  }
  const option = (column.options ?? []).find((item) => item.id === value);
  return qaTcEnvResultValue(option?.label ?? value) ?? null;
}

/** 결과를 적는 열, 환경별 결과와 Status */
export function isQaTcResultColumn(column: QaTcColumn): boolean {
  return (
    column.kind === QaTcColumnKind.envResult ||
    qaTcColumnTypeOf(column) === QaTcColumnType.status
  );
}

/** 결과 열 한 칸의 결과, 적지 않았으면 null */
export function qaTcColumnResult(
  row: QaTcRow,
  column: QaTcColumn,
): QaTcResult | null {
  const value = row.cells[column.id] ?? '';
  return column.kind === QaTcColumnKind.envResult
    ? (qaTcEnvResultValue(value) ?? null)
    : statusResult(column, value);
}

/** 행 결과와 모든 결과 열의 값 */
export function qaTcRowResults(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): Array<QaTcResult | null> {
  return [
    row.result,
    ...columns
      .filter(isQaTcResultColumn)
      .map((column) => qaTcColumnResult(row, column)),
  ];
}

/** 결과 여러 개의 상태, 실패, 진행 중, 성공 순으로 우선, 모두 비었으면 미실행 */
export function qaTcResultState(
  values: ReadonlyArray<QaTcResult | null>,
): QaTcResult | QaBlockerState {
  const found = [FAIL, IN_PROGRESS, PASS].find((value) =>
    values.includes(value),
  );
  return found ?? QaBlockerState.enum.not_run;
}

/** 행의 상태, Status, 환경 결과 중 실패가 있으면 실패, 아니면 성공 */
export function qaTcRowOutcome(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): QaTcResult | null {
  const values = qaTcRowResults(row, columns);
  if (values.includes(FAIL)) {
    return FAIL;
  }
  return values.includes(PASS) ? PASS : null;
}

/** 성공과 실패 없이 진행 중만 기록한 행 */
export function qaTcRowInProgress(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): boolean {
  return (
    qaTcRowOutcome(row, columns) === null &&
    qaTcRowResults(row, columns).includes(IN_PROGRESS)
  );
}

/** 결과 말고 쓴 내용이 없는 행, 새 시트의 빈 행 */
export function qaTcRowBlank(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): boolean {
  return (
    row.name.trim() === '' &&
    row.note.trim() === '' &&
    (row.links ?? []).length === 0 &&
    columns
      .filter((column) => !isQaTcResultColumn(column))
      .every((column) => (row.cells[column.id] ?? '').trim() === '')
  );
}

/** 처음으로 글이 있는 텍스트 칸, 없으면 행 이름 */
export function qaTcRowTitle(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): string {
  const text = columns
    .filter(
      (column) =>
        !isQaTcResultColumn(column) &&
        qaTcColumnTypeOf(column) === QaTcColumnType.text,
    )
    .map((column) => (row.cells[column.id] ?? '').trim())
    .find((value) => value !== '');
  return text ?? row.name.trim();
}

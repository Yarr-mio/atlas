import {
  QA_TC_STATUS_TODO,
  QaTcColumnKind,
  QaTcColumnType,
  QaTcResult,
  qaTcEnvResultValue,
  type QaTcColumn,
  type QaTcRow,
} from '@polaris/schema';
import { qaTcColumnTypeOf } from '@polaris/doc-model';
import { QA_TC_RESULT_LABEL } from '@/features/qa/lib/qa-tc-view';

const PASS = QaTcResult.enum.pass;
const FAIL = QaTcResult.enum.fail;

function labeledResult(value: string, label: string): QaTcResult | null {
  if (value === PASS || label === QA_TC_RESULT_LABEL[PASS]) {
    return PASS;
  }
  if (value === FAIL || label === QA_TC_RESULT_LABEL[FAIL]) {
    return FAIL;
  }
  return qaTcEnvResultValue(label) ?? null;
}

function statusResult(column: QaTcColumn, value: string): QaTcResult | null {
  if (value === '' || value === QA_TC_STATUS_TODO) {
    return null;
  }
  const option = (column.options ?? []).find((item) => item.id === value);
  return labeledResult(value, option?.label ?? value);
}

function cellResult(
  column: QaTcColumn,
  value: string,
): QaTcResult | null | undefined {
  if (column.kind === QaTcColumnKind.envResult) {
    return qaTcEnvResultValue(value) ?? null;
  }
  if (qaTcColumnTypeOf(column) === QaTcColumnType.status) {
    return statusResult(column, value);
  }
  return undefined;
}

/** 행의 상태, Status, 환경 결과 중 실패가 있으면 실패, 아니면 성공 */
export function qaTcRowOutcome(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): QaTcResult | null {
  const values: Array<QaTcResult | null> = [row.result];
  for (const column of columns) {
    const parsed = cellResult(column, row.cells[column.id] ?? '');
    if (parsed !== undefined) {
      values.push(parsed);
    }
  }
  if (values.includes(FAIL)) {
    return FAIL;
  }
  if (values.includes(PASS)) {
    return PASS;
  }
  return null;
}

/** 결과, Status, 환경별 결과 중 실패가 있으면 버그 리포트 대상 */
export function qaTcRowNeedsBugReport(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): boolean {
  return qaTcRowOutcome(row, columns) === FAIL;
}

import {
  QA_TC_STATUS_TODO,
  QaTcColumnKind,
  QaTcColumnType,
  QaTcResult,
  qaTcDefaultOptions,
  type QaTcColumn,
  type QaTcColumnType as QaTcColumnTypeName,
  type QaTcOption,
} from '@polaris/schema';
import { qaTcColumnTypeOf } from '@polaris/doc-model';
import {
  QA_TC_RESULT_EMPTY_LABEL,
  QA_TC_RESULT_LABEL,
} from '@/features/qa/lib/qa-tc-view';

function optionsOf(column: QaTcColumn): readonly QaTcOption[] {
  if (column.options && column.options.length > 0) {
    return column.options;
  }
  return qaTcDefaultOptions(qaTcColumnTypeOf(column) as QaTcColumnTypeName);
}

function optionLabel(column: QaTcColumn, value: string): string {
  return (
    optionsOf(column).find((option) => option.id === value)?.label ?? value
  );
}

function envLabel(value: string): string {
  if (value === '' || value === QA_TC_STATUS_TODO) {
    return QA_TC_RESULT_EMPTY_LABEL;
  }
  const parsed = QaTcResult.safeParse(value);
  if (parsed.success) {
    return QA_TC_RESULT_LABEL[parsed.data];
  }
  return value;
}

/** Status, Select, 환경 결과 칸의 화면 표시 이름 */
export function qaTcCellDisplay(column: QaTcColumn, value: string): string {
  if (column.kind === QaTcColumnKind.envResult) {
    return envLabel(value);
  }
  const type = qaTcColumnTypeOf(column);
  if (type === QaTcColumnType.status) {
    if (value === '' || value === QA_TC_STATUS_TODO) {
      return optionLabel(column, QA_TC_STATUS_TODO);
    }
    return optionLabel(column, value);
  }
  if (type === QaTcColumnType.select) {
    return value === '' ? '' : optionLabel(column, value);
  }
  return value;
}

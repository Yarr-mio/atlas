import {
  QA_TC_STATUS_TODO,
  qaTcDefaultOptions,
  type QaTcColumn,
  type QaTcOption,
} from '@polaris/schema';
import { QaTcChoiceMenu } from '@/features/qa/components/QaTcChoiceMenu';
import { qaTcOptionTone } from '@/features/qa/lib/qa-tc-option-tone';

function optionsOf(column: QaTcColumn): readonly QaTcOption[] {
  if (column.options && column.options.length > 0) {
    return column.options;
  }
  return qaTcDefaultOptions('status');
}

function statusValue(value: string): string {
  if (value === '' || value === QA_TC_STATUS_TODO) {
    return QA_TC_STATUS_TODO;
  }
  return value;
}

export function QaTcStatusCell({
  column,
  value,
  label,
  readOnly,
  onWrite,
  onOptions,
}: {
  column: QaTcColumn;
  value: string;
  label: string;
  readOnly: boolean;
  onWrite: (value: string) => void;
  onOptions?: (options: QaTcOption[]) => void;
}) {
  const options = optionsOf(column);
  return (
    <QaTcChoiceMenu
      label={label}
      current={statusValue(value)}
      options={options}
      tones={options.map((option, index) =>
        qaTcOptionTone('status', option, index),
      )}
      dot
      emptyLabel="할 일"
      readOnly={readOnly}
      onWrite={onWrite}
      onOptions={onOptions}
    />
  );
}

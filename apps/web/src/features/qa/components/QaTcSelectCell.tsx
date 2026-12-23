import {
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
  return qaTcDefaultOptions('select');
}

export function QaTcSelectCell({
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
      current={value}
      options={options}
      tones={options.map((option, index) =>
        qaTcOptionTone('select', option, index),
      )}
      dot={false}
      emptyLabel="선택"
      readOnly={readOnly}
      onWrite={onWrite}
      onOptions={onOptions}
    />
  );
}

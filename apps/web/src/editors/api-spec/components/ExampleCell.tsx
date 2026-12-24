import { FIXED_DOC_EXAMPLE_MAX } from '@polaris/schema';
import { useState } from 'react';
import { AddButton } from '@/editors/api-spec/components/AddButton';
import { TextCell } from '@/editors/api-spec/components/TextCell';

export interface ExampleCellProps {
  label: string;
  value: string;
  onChange: (text: string) => void;
}

/** 본문 예시. 비어 있으면 `＋ 예시 추가`만 보인다 */
export function ExampleCell({ label, value, onChange }: ExampleCellProps) {
  const [opened, setOpened] = useState(false);
  return value === '' && !opened ? (
    <AddButton label="예시 추가" onAdd={() => setOpened(true)} />
  ) : (
    <div className="rounded-control border border-border bg-surface-subtle px-3 py-2">
      <TextCell
        label={label}
        value={value}
        placeholder="예시 본문(JSON)"
        maxLength={FIXED_DOC_EXAMPLE_MAX}
        onChange={onChange}
        className="max-h-80 font-mono text-code"
      />
    </div>
  );
}

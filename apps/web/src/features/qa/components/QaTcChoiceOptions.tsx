import {
  QA_TC_OPTION_LABEL_MAX,
  QA_TC_OPTION_LIMIT,
  type QaTcOption,
} from '@polaris/schema';
import { useState } from 'react';
import { Button, Input, MenuSeparator } from '@/ui';

function renameOption(
  options: readonly QaTcOption[],
  id: string,
  label: string,
): QaTcOption[] {
  return options.map((item) => (item.id === id ? { ...item, label } : item));
}

function OptionRename({
  option,
  options,
  onOptions,
}: {
  option: QaTcOption;
  options: readonly QaTcOption[];
  onOptions: (options: QaTcOption[]) => void;
}) {
  return (
    <Input
      aria-label={`${option.label} 선택지 이름`}
      size="md"
      defaultValue={option.label}
      maxLength={QA_TC_OPTION_LABEL_MAX}
      onBlur={(event) => {
        const label = event.currentTarget.value.trim();
        if (label === '' || label === option.label) {
          return;
        }
        onOptions(renameOption(options, option.id, label));
      }}
    />
  );
}

function OptionAdd({
  options,
  onOptions,
}: {
  options: readonly QaTcOption[];
  onOptions: (options: QaTcOption[]) => void;
}) {
  const [draft, setDraft] = useState('');
  if (options.length >= QA_TC_OPTION_LIMIT) {
    return null;
  }
  return (
    <div className="flex items-center gap-1 px-1">
      <Input
        aria-label="항목 추가"
        size="md"
        value={draft}
        maxLength={QA_TC_OPTION_LABEL_MAX}
        placeholder="항목 추가"
        onChange={(event) => setDraft(event.currentTarget.value)}
      />
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          const label = draft.trim();
          if (label === '') {
            return;
          }
          onOptions([...options, { id: crypto.randomUUID(), label }]);
          setDraft('');
        }}
      >
        추가
      </Button>
    </div>
  );
}

/** 선택 메뉴 아래 항목 추가와 이름 수정 */
export function QaTcChoiceOptions({
  options,
  onOptions,
}: {
  options: readonly QaTcOption[];
  onOptions: (options: QaTcOption[]) => void;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <MenuSeparator />
      {editing &&
        options.map((option) => (
          <OptionRename
            key={option.id}
            option={option}
            options={options}
            onOptions={onOptions}
          />
        ))}
      <OptionAdd options={options} onOptions={onOptions} />
      <Button
        variant="ghost"
        size="sm"
        className="mx-1 self-start"
        onClick={() => setEditing((value) => !value)}
      >
        {editing ? '완료' : '수정'}
      </Button>
    </>
  );
}

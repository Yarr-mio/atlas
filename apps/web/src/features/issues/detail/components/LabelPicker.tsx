import {
  type Label,
  LABEL_NAME_MAX,
  LabelColor,
  type LabelColor as Color,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Checkbox } from '@/ui/Choice';
import { Badge, Button, Input, Popover, Select } from '@/ui';

const LABEL = '라벨';
const NEW_NAME = '새 라벨 이름';
const COLOR = '라벨 색';
const NONE = '없음';
const COLOR_OPTIONS = LabelColor.options.map((color) => ({
  value: color,
  label: color,
}));

export interface LabelPickerProps {
  labels: readonly Label[];
  selected: readonly Label[];
  busy: boolean;
  onChange: (labelIds: string[]) => void;
  /** 새 라벨을 만들고 이 이슈에 붙인다 */
  onCreate: (name: string, color: Color) => Promise<void>;
}

function NewLabelForm({
  busy,
  onCreate,
}: Pick<LabelPickerProps, 'busy' | 'onCreate'>) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<Color>(LabelColor.enum.neutral);
  const trimmed = name.trim();
  return (
    <div className="flex flex-col gap-1.5 border-t border-border-subtle p-1 pt-2">
      <Input
        aria-label={NEW_NAME}
        placeholder={NEW_NAME}
        value={name}
        maxLength={LABEL_NAME_MAX}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      <div className="flex items-center gap-2">
        <Select
          label={COLOR}
          hideLabel
          size="sm"
          className="w-fit"
          value={color}
          options={COLOR_OPTIONS}
          onChange={setColor}
        />
        <Badge tone={color}>{trimmed === '' ? LABEL : trimmed}</Badge>
        <Button
          size="sm"
          className="ml-auto"
          disabled={busy || trimmed === ''}
          onClick={() => void onCreate(trimmed, color).then(() => setName(''))}
        >
          만들기
        </Button>
      </div>
    </div>
  );
}

/** 라벨 줄: 붙은 라벨(색은 Badge 토큰) + 고르기(켜고 끄기) · 새로 만들기 */
export function LabelPicker({
  labels,
  selected,
  busy,
  onChange,
  onCreate,
}: LabelPickerProps) {
  const ids = new Set(selected.map(({ id }) => id));
  const toggle = (id: string) =>
    onChange(
      ids.has(id) ? [...ids].filter((item) => item !== id) : [...ids, id],
    );
  return (
    <div className="flex flex-wrap items-center gap-1">
      {selected.length === 0 && (
        <span className="text-body-sm text-text-tertiary">{NONE}</span>
      )}
      {selected.map((label) => (
        <Badge key={label.id} tone={label.color}>
          {label.name}
        </Badge>
      ))}
      <Popover
        role="dialog"
        label={LABEL}
        trigger={(trigger) => (
          <button
            type="button"
            aria-label="라벨 고르기"
            className="inline-flex size-6 items-center justify-center rounded-sm text-icon-subtle hover:bg-surface-hover"
            {...trigger}
          >
            <Plus aria-hidden className="size-4" />
          </button>
        )}
      >
        <div className="flex w-60 flex-col p-1">
          {labels.map((label) => (
            <Checkbox
              key={label.id}
              checked={ids.has(label.id)}
              onChange={() => toggle(label.id)}
            >
              <Badge tone={label.color}>{label.name}</Badge>
            </Checkbox>
          ))}
          <NewLabelForm busy={busy} onCreate={onCreate} />
        </div>
      </Popover>
    </div>
  );
}

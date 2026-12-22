import {
  type Label,
  LABEL_NAME_MAX,
  LabelColor,
  type LabelColor as Color,
} from '@polaris/schema';
import { Plus } from 'lucide-react';
import { type KeyboardEvent, useState } from 'react';
import { isComposingKey } from '@/shared/composing-key';
import { Checkbox } from '@/ui/Choice';
import { Badge, Button, Input, Popover, Select } from '@/ui';

const ENTER = 'Enter';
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
  /** 라벨 하나 붙이기(true) · 떼기(false) */
  onToggle: (labelId: string, add: boolean) => void;
  /** 새 라벨을 만들고 이 이슈에 붙인다 */
  onCreate: (name: string, color: Color) => Promise<void>;
  /** 새 라벨을 만들지 못한 이유 */
  createError?: string;
}

function NewLabelForm({
  busy,
  onCreate,
  createError,
}: Pick<LabelPickerProps, 'busy' | 'onCreate' | 'createError'>) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<Color>(LabelColor.enum.neutral);
  const trimmed = name.trim();
  const blocked = busy || trimmed === '';
  const create = () =>
    void onCreate(trimmed, color).then(
      () => setName(''),
      () => undefined,
    );
  const createOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== ENTER || isComposingKey(event)) {
      return;
    }
    event.preventDefault();
    if (!blocked) {
      create();
    }
  };
  return (
    <div className="flex flex-col gap-1.5 border-t border-border-subtle p-1 pt-2">
      <Input
        aria-label={NEW_NAME}
        placeholder={NEW_NAME}
        value={name}
        maxLength={LABEL_NAME_MAX}
        error={createError}
        onChange={(event) => setName(event.currentTarget.value)}
        onKeyDown={createOnEnter}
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
          disabled={blocked}
          onClick={create}
        >
          만들기
        </Button>
      </div>
    </div>
  );
}

/** 라벨 고르기 팝오버 안: 켜고 끄기 + 새로 만들기. 이슈 상세와 새 이슈 창이 같이 쓴다 */
export function LabelOptions({
  labels,
  selected,
  onToggle,
  ...create
}: LabelPickerProps) {
  const ids = new Set(selected.map(({ id }) => id));
  return (
    <div className="flex w-60 flex-col p-1">
      <div className="flex max-h-48 flex-col overflow-y-auto">
        {labels.map((label) => (
          <Checkbox
            key={label.id}
            checked={ids.has(label.id)}
            onChange={() => onToggle(label.id, !ids.has(label.id))}
          >
            <Badge tone={label.color}>{label.name}</Badge>
          </Checkbox>
        ))}
      </div>
      <NewLabelForm {...create} />
    </div>
  );
}

/** 라벨 줄: 붙은 라벨(색은 Badge 토큰) + 고르기(켜고 끄기) · 새로 만들기 */
export function LabelPicker(props: LabelPickerProps) {
  const { selected } = props;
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
        <LabelOptions {...props} />
      </Popover>
    </div>
  );
}

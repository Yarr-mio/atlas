import type { QaTcOption } from '@polaris/schema';
import { QaTcChoiceOptions } from '@/features/qa/components/QaTcChoiceOptions';
import { Badge, cx, Menu, MenuItem, type BadgeTone } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

function OptionBadge({
  label,
  tone,
  dot,
}: {
  label: string;
  tone: BadgeTone;
  dot: boolean;
}) {
  return (
    <Badge tone={tone} dot={dot}>
      {label}
    </Badge>
  );
}

function ChoiceTrigger({
  label,
  text,
  tone,
  dot,
  trigger,
}: {
  label: string;
  text: string;
  tone: BadgeTone;
  dot: boolean;
  trigger: object;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cx(
        FOCUS_RING,
        'inline-flex items-center rounded-full px-2 py-1',
      )}
      {...trigger}
    >
      <OptionBadge label={text} tone={tone} dot={dot} />
    </button>
  );
}

function ChoiceItems({
  current,
  options,
  tones,
  dot,
  onWrite,
}: {
  current: string;
  options: readonly QaTcOption[];
  tones: readonly BadgeTone[];
  dot: boolean;
  onWrite: (value: string) => void;
}) {
  return options.map((option, optionIndex) => (
    <MenuItem
      key={option.id}
      selected={option.id === current}
      onSelect={() => onWrite(option.id)}
    >
      <OptionBadge
        label={option.label}
        tone={tones[optionIndex] ?? 'neutral'}
        dot={dot}
      />
    </MenuItem>
  ));
}

/** Status, Select 라벨과 선택 메뉴 */
export function QaTcChoiceMenu({
  label,
  current,
  options,
  tones,
  dot,
  emptyLabel,
  readOnly,
  onWrite,
  onOptions,
}: {
  label: string;
  current: string;
  options: readonly QaTcOption[];
  tones: readonly BadgeTone[];
  dot: boolean;
  emptyLabel: string;
  readOnly: boolean;
  onWrite: (value: string) => void;
  onOptions?: (options: QaTcOption[]) => void;
}) {
  const index = options.findIndex((option) => option.id === current);
  const selected = index >= 0 ? options[index] : undefined;
  const tone = (index >= 0 ? tones[index] : undefined) ?? 'neutral';
  const text = selected?.label ?? emptyLabel;
  if (readOnly) {
    return (
      <div className="px-2 py-1">
        <OptionBadge label={text} tone={tone} dot={dot} />
      </div>
    );
  }
  return (
    <ChoiceMenu
      label={label}
      text={text}
      tone={tone}
      dot={dot}
      current={current}
      options={options}
      tones={tones}
      onWrite={onWrite}
      onOptions={onOptions}
    />
  );
}

function ChoiceMenu({
  label,
  text,
  tone,
  dot,
  current,
  options,
  tones,
  onWrite,
  onOptions,
}: {
  label: string;
  text: string;
  tone: BadgeTone;
  dot: boolean;
  current: string;
  options: readonly QaTcOption[];
  tones: readonly BadgeTone[];
  onWrite: (value: string) => void;
  onOptions?: (options: QaTcOption[]) => void;
}) {
  return (
    <Menu
      label={label}
      className="min-w-48"
      trigger={(trigger) => (
        <ChoiceTrigger
          label={label}
          text={text}
          tone={tone}
          dot={dot}
          trigger={trigger}
        />
      )}
    >
      <ChoiceItems
        current={current}
        options={options}
        tones={tones}
        dot={dot}
        onWrite={onWrite}
      />
      {onOptions && (
        <QaTcChoiceOptions options={options} onOptions={onOptions} />
      )}
    </Menu>
  );
}

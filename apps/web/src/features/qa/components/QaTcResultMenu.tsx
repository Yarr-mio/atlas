import type { QaTcResult } from '@polaris/schema';
import { ChevronDown } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import {
  QA_TC_RESULT_EMPTY,
  QA_TC_RESULT_EMPTY_LABEL,
  QA_TC_RESULT_LABEL,
} from '@/features/qa/lib/qa-tc-view';
import { Badge, cx, Popover, type BadgeTone } from '@/ui';
import { Checkbox } from '@/ui/Choice';
import { FOCUS_RING } from '@/ui/focus';

export const QA_TC_RESULT_MENU_TITLE = '상태';

interface ResultChoice {
  value: string;
  label: string;
  tone: BadgeTone;
  stored: QaTcResult | null;
}

export const QA_TC_RESULT_CHOICES: readonly ResultChoice[] = [
  {
    value: QA_TC_RESULT_EMPTY,
    label: QA_TC_RESULT_EMPTY_LABEL,
    tone: 'neutral',
    stored: null,
  },
  {
    value: 'in_progress',
    label: QA_TC_RESULT_LABEL.in_progress,
    tone: 'info',
    stored: 'in_progress',
  },
  {
    value: 'pass',
    label: QA_TC_RESULT_LABEL.pass,
    tone: 'success',
    stored: 'pass',
  },
  {
    value: 'fail',
    label: QA_TC_RESULT_LABEL.fail,
    tone: 'danger',
    stored: 'fail',
  },
];

export function resultChoice(value: QaTcResult | null): ResultChoice {
  return (
    QA_TC_RESULT_CHOICES.find((choice) => choice.stored === value) ??
    QA_TC_RESULT_CHOICES[0]!
  );
}

const OPTION_SELECTOR = 'input[type="checkbox"]';
const ARROW = { down: 'ArrowDown', up: 'ArrowUp', enter: 'Enter' } as const;

function moveChoiceFocus(event: KeyboardEvent<HTMLDivElement>) {
  const step = event.key === ARROW.down ? 1 : event.key === ARROW.up ? -1 : 0;
  if (step === 0) {
    return;
  }
  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLInputElement>(OPTION_SELECTOR),
  );
  const index = items.findIndex((item) => item === document.activeElement);
  const next = items[(index + step + items.length) % items.length];
  event.preventDefault();
  next?.focus();
}

function focusCurrent(panel: HTMLDivElement) {
  (
    panel.querySelector<HTMLInputElement>(`${OPTION_SELECTOR}:checked`) ??
    panel.querySelector<HTMLInputElement>(OPTION_SELECTOR)
  )?.focus();
}

function Choices({
  current,
  onChange,
  close,
}: {
  current: string;
  onChange: (value: QaTcResult | null) => void;
  close: () => void;
}) {
  return (
    <fieldset className="flex w-56 flex-col">
      <legend className="px-2 pt-2 pb-1 text-caption font-medium text-text-tertiary">
        {QA_TC_RESULT_MENU_TITLE}
      </legend>
      {QA_TC_RESULT_CHOICES.map((choice) => (
        <Checkbox
          key={choice.value}
          checked={choice.value === current}
          onChange={() => {
            onChange(choice.stored);
            close();
          }}
          onKeyDown={(event) => {
            if (event.key === ARROW.enter) {
              event.preventDefault();
              onChange(choice.stored);
              close();
            }
          }}
        >
          <Badge tone={choice.tone} dot>
            {choice.label}
          </Badge>
        </Checkbox>
      ))}
    </fieldset>
  );
}

export function QaTcResultMenu({
  label,
  value,
  onChange,
}: {
  label: string;
  value: QaTcResult | null;
  onChange: (value: QaTcResult | null) => void;
}) {
  const current = resultChoice(value).value;
  return (
    <Popover
      role="dialog"
      label={label}
      onOpen={focusCurrent}
      onKeyDown={moveChoiceFocus}
      trigger={(trigger) => (
        <button
          type="button"
          role="combobox"
          aria-label={label}
          {...trigger}
          className={cx(
            FOCUS_RING,
            'flex h-7 w-full items-center justify-between gap-2 rounded-control border border-transparent bg-transparent pr-2 pl-2.5 text-left text-body-sm',
          )}
        >
          <span className="invisible min-w-0 flex-1 truncate">
            {resultChoice(value).label}
          </span>
          <ChevronDown aria-hidden className="size-3.5 shrink-0 text-icon" />
        </button>
      )}
    >
      {(close) => (
        <>
          <Choices current={current} onChange={onChange} close={close} />
        </>
      )}
    </Popover>
  );
}

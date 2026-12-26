import { Check } from 'lucide-react';
import { useId } from 'react';
import type { KeyboardEvent } from 'react';
import { cx } from '@/ui/cx';
import { moveMenuFocus } from '@/ui/menu-navigation';
import { PickerTrigger } from '@/ui/PickerTrigger';
import type { PickerSize } from '@/ui/PickerTrigger';
import { Popover } from '@/ui/Popover';
import type { PopoverTriggerProps } from '@/ui/Popover';

export type SelectSize = PickerSize;

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

const OPTION_SELECTOR = '[role="option"]';
const SELECTED_OPTION_SELECTOR = '[role="option"][aria-selected="true"]';
const OPEN_KEYS: readonly string[] = ['ArrowDown', 'ArrowUp'];

function options(listbox: HTMLElement): HTMLElement[] {
  return Array.from(listbox.querySelectorAll<HTMLElement>(OPTION_SELECTOR));
}

function focusSelectedOption(listbox: HTMLDivElement) {
  (
    listbox.querySelector<HTMLElement>(SELECTED_OPTION_SELECTOR) ??
    options(listbox)[0]
  )?.focus();
}

const moveFocus = (event: KeyboardEvent<HTMLDivElement>) =>
  moveMenuFocus(event, OPTION_SELECTOR);

/** 닫힌 상태에서 ↑ · ↓로도 연다(네이티브 select와 같게) */
function openWithArrow(event: KeyboardEvent<HTMLButtonElement>) {
  if (OPEN_KEYS.includes(event.key)) {
    event.preventDefault();
    event.currentTarget.click();
  }
}

interface TriggerProps<T extends string> {
  popover: PopoverTriggerProps;
  labelId: string;
  ariaLabel?: string;
  selected: SelectOption<T> | undefined;
  placeholder?: string;
  size: SelectSize;
  disabled?: boolean;
  className?: string;
}

function SelectTrigger<T extends string>({
  popover,
  labelId,
  ariaLabel,
  selected,
  placeholder,
  size,
  disabled,
  className,
}: TriggerProps<T>) {
  return (
    <PickerTrigger
      role="combobox"
      size={size}
      empty={!selected}
      className={className}
      aria-labelledby={ariaLabel ? undefined : labelId}
      aria-label={ariaLabel}
      disabled={disabled}
      onKeyDown={openWithArrow}
      {...popover}
    >
      {selected?.label ?? placeholder}
    </PickerTrigger>
  );
}

interface OptionItemProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
}

/** 목록 한 줄: 선택된 값은 강조 글자 + 체크(MenuItem State=Selected) */
function SelectOptionItem({ label, selected, onSelect }: OptionItemProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      onClick={onSelect}
      className={cx(
        'flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-body-sm whitespace-nowrap outline-none hover:bg-surface-hover focus-visible:bg-surface-hover',
        selected ? 'text-text-accent' : 'text-text',
      )}
    >
      <span className="flex-1">{label}</span>
      {selected && <Check aria-hidden className="size-4 text-icon-accent" />}
    </button>
  );
}

export interface SelectProps<T extends string> {
  /** 칸 위에 보이는 라벨. 화면에 라벨이 따로 있으면 hideLabel로 숨기고 접근 이름으로만 쓴다 */
  label: string;
  hideLabel?: boolean;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** 목록이 열리고 닫힐 때 알린다 */
  onOpenChange?: (open: boolean) => void;
  size?: SelectSize;
  disabled?: boolean;
  /** 트리거 너비. 기본은 칸을 채움(FILL), 내용에 맞추려면 w-fit */
  className?: string;
  /** 값이 어느 항목과도 맞지 않을 때(아직 고르지 않음) 보이는 글 */
  placeholder?: string;
}

/** 디자인 시스템 Select(`210:2597`): 값 + ⌄. 열면 선택된 항목에 포커스, 화살표 · Home · End로 오가고 Enter · Space로 고른다 */
export function Select<T extends string>({
  label,
  hideLabel,
  value,
  options: items,
  onChange,
  onOpenChange,
  size = 'md',
  disabled,
  className = 'w-full',
  placeholder,
}: SelectProps<T>) {
  const labelId = useId();
  const selected = items.find((item) => item.value === value);
  return (
    <div className="flex flex-col gap-1.5">
      {!hideLabel && (
        <span id={labelId} className="text-body-sm font-medium text-text">
          {label}
        </span>
      )}
      <Popover
        role="listbox"
        label={label}
        className="min-w-[anchor-size(width)]!"
        onOpen={focusSelectedOption}
        onOpenChange={onOpenChange}
        onKeyDown={moveFocus}
        trigger={(popover) => (
          <SelectTrigger
            popover={popover}
            labelId={labelId}
            ariaLabel={hideLabel ? label : undefined}
            selected={selected}
            placeholder={placeholder}
            size={size}
            disabled={disabled}
            className={className}
          />
        )}
      >
        {(close) =>
          items.map((item) => (
            <SelectOptionItem
              key={item.value}
              label={item.label}
              selected={item.value === value}
              onSelect={() => {
                onChange(item.value);
                close();
              }}
            />
          ))
        }
      </Popover>
    </div>
  );
}

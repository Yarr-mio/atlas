import { type KeyboardEvent, type ReactNode, useState } from 'react';
import { isComposingKey } from '@/shared/composing-key';
import { cx } from '@/ui';
import { moveMenuFocus } from '@/ui/menu-navigation';

const OPTION = '[data-search-option]';
const PICK_KEY = 'Enter';

export interface SearchOption {
  readonly value: string;
  readonly label: string;
  /** 이름 옆에 흐리게 붙는 말 */
  readonly hint?: string;
  readonly selected?: boolean;
}

export interface SearchListProps {
  label: string;
  placeholder: string;
  options: readonly SearchOption[];
  onPick: (value: string) => void;
  /** 목록에 없는 글을 그대로 쓰게 할 때 그 줄의 이름 */
  createLabel?: (text: string) => string;
  empty?: string;
  children?: ReactNode;
}

/** 찾는 글에 맞는 줄. 목록에 없는 글이면 `createLabel` 줄을 끝에 더한다 */
function matching(
  options: readonly SearchOption[],
  text: string,
  createLabel: SearchListProps['createLabel'],
): readonly SearchOption[] {
  const needle = text.toLowerCase();
  const found = options.filter(({ label }) =>
    label.toLowerCase().includes(needle),
  );
  const isNew =
    createLabel !== undefined &&
    text !== '' &&
    !options.some(({ value }) => value === text);
  return isNew ? [...found, { value: text, label: createLabel(text) }] : found;
}

function OptionRow({
  option: { label, hint, selected },
  onPick,
}: {
  option: SearchOption;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      data-search-option
      aria-pressed={selected}
      onClick={onPick}
      className={cx(
        'flex min-h-8 shrink-0 items-center gap-2 rounded-sm px-2 text-left text-body-sm outline-none hover:bg-surface-hover focus-visible:bg-surface-hover',
        selected ? 'text-text-accent' : 'text-text',
      )}
    >
      <span className="min-w-0 truncate">{label}</span>
      {hint && (
        <span className="min-w-0 flex-1 truncate text-caption text-text-tertiary">
          {hint}
        </span>
      )}
    </button>
  );
}

/** 찾아서 하나 고르는 목록(타입 · 공용 스키마 · 태그 · 에러 코드). Enter는 맨 위 줄, ↑↓로 오간다 */
export function SearchList({
  label,
  placeholder,
  options,
  onPick,
  createLabel,
  empty = '없습니다.',
  children,
}: SearchListProps) {
  const [query, setQuery] = useState('');
  const text = query.trim();
  const shown = matching(options, text, createLabel);
  const pick = (value: string) => {
    onPick(value);
    setQuery('');
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const [first] = shown;
    if (event.key === PICK_KEY && !isComposingKey(event)) {
      event.preventDefault();
      if (first && text !== '') {
        pick(first.value);
      }
    }
  };
  return (
    <div
      className="flex w-60 flex-col gap-1"
      onKeyDown={(event) => moveMenuFocus(event, OPTION)}
    >
      <input
        autoFocus
        aria-label={label}
        placeholder={placeholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={onKeyDown}
        className="h-8 rounded-sm bg-surface-subtle px-2 text-body-sm outline-none placeholder:text-text-placeholder"
      />
      <div className="flex max-h-64 flex-col overflow-y-auto">
        {shown.map((option) => (
          <OptionRow
            key={option.value}
            option={option}
            onPick={() => pick(option.value)}
          />
        ))}
        {shown.length === 0 && (
          <p className="px-2 py-1.5 text-body-sm text-text-tertiary">{empty}</p>
        )}
      </div>
      {children}
    </div>
  );
}

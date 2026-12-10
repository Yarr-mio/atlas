import { EmailCodePolicy } from '@polaris/schema';
import {
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
} from 'react';
import { cx } from '@/ui';

const DIGITS = /\d/g;
const Key = { Backspace: 'Backspace' } as const;
const BOX_INDEXES = Array.from({ length: EmailCodePolicy.length }, (_, i) => i);
const LAST_INDEX = EmailCodePolicy.length - 1;

export interface CodeInputProps {
  /** 지금까지 입력한 숫자 (앞에서부터 채운다) */
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
}

function digitsOf(raw: string): string {
  return (raw.match(DIGITS) ?? []).join('');
}

/** 칸 i에 쓴 글자를 앞에서부터 채운 값에 반영하고 다음 칸으로 옮긴다 */
function useCodeBoxes(value: string, onChange: (value: string) => void) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const pendingFocus = useRef<number | null>(null);
  const focusBox = (index: number) => {
    boxes.current[Math.min(index, LAST_INDEX)]?.focus();
  };
  /** 새 값이 그려진 뒤 옮긴다. 먼저 옮기면 onFocus가 이전 값으로 판단한다 */
  const focusAfterRender = (index: number) => {
    pendingFocus.current = index;
  };
  useEffect(() => {
    if (pendingFocus.current !== null) {
      focusBox(pendingFocus.current);
      pendingFocus.current = null;
    }
  });

  const write = (index: number, raw: string) => {
    const typed = digitsOf(raw);
    if (typed === '') {
      onChange(value.slice(0, index));
      return;
    }
    onChange(
      (value.slice(0, index) + typed + value.slice(index + typed.length)).slice(
        0,
        EmailCodePolicy.length,
      ),
    );
    focusAfterRender(index + typed.length);
  };

  return {
    ref: (index: number) => (node: HTMLInputElement | null) => {
      boxes.current[index] = node;
    },
    /** 빈 칸을 건너뛰지 않도록 첫 빈 칸으로 보낸다. 찬 칸은 선택해 덮어쓴다 */
    onFocus: (index: number) => (event: FocusEvent<HTMLInputElement>) => {
      if (index > value.length) {
        focusBox(value.length);
        return;
      }
      event.target.select();
    },
    onChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => {
      write(index, event.target.value);
    },
    /** 빈 칸에서 지우면 앞 칸을 지운다 */
    onKeyDown: (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== Key.Backspace || value[index] !== undefined) {
        return;
      }
      event.preventDefault();
      onChange(value.slice(0, index - 1));
      focusAfterRender(index - 1);
    },
  };
}

/** 인증번호 6칸 (A02). 붙여넣기 · 자동 완성은 여러 칸에 나눠 채운다 */
export function CodeInput({
  value,
  onChange,
  invalid,
  disabled,
  describedBy,
}: CodeInputProps) {
  const box = useCodeBoxes(value, onChange);
  return (
    <div
      className="flex gap-2.5"
      role="group"
      aria-label="인증번호"
      aria-describedby={describedBy}
    >
      {BOX_INDEXES.map((index) => (
        <input
          key={index}
          ref={box.ref(index)}
          aria-label={`인증번호 ${index + 1}번째 자리`}
          aria-invalid={invalid ? true : undefined}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          disabled={disabled}
          value={value[index] ?? ''}
          onFocus={box.onFocus(index)}
          onChange={box.onChange(index)}
          onKeyDown={box.onKeyDown(index)}
          className={cx(
            'h-12 w-0 min-w-0 flex-1 rounded-control border border-border bg-surface text-center text-h3 font-semibold text-text outline-none focus:border-border-focus focus:shadow-focus disabled:bg-surface-muted',
            invalid && 'border-border-danger',
          )}
        />
      ))}
    </div>
  );
}

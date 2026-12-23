import { useRef } from 'react';
import { useFocusWhenShown } from '@/editors/canvas/hooks/use-focus-when-shown';
import { useDraft } from '@/shared/draft';
import { cx } from '@/ui';

export interface CanvasInlineInputProps {
  label: string;
  value: string;
  commit: (text: string) => string | null;
  onDone: () => void;
}

/** 캔버스 카드 안에서 바로 고치는 칸. 열리면 글 전체를 골라 둔다 */
export function CanvasInlineInput({
  label,
  value,
  commit,
  onDone,
}: CanvasInlineInputProps) {
  const { error, field } = useDraft({ value, commit, onDone });
  const input = useRef<HTMLInputElement>(null);
  useFocusWhenShown(input);
  return (
    <span className="relative block w-full min-w-0">
      <input
        aria-label={label}
        aria-invalid={error ? true : undefined}
        ref={input}
        onFocus={(event) => event.currentTarget.select()}
        onPointerDown={(event) => event.stopPropagation()}
        {...field}
        className={cx(
          'nodrag nopan w-full min-w-0 rounded-sm bg-surface px-1 text-text outline-none ring-1',
          error ? 'ring-border-danger' : 'ring-border-focus',
        )}
      />
      {error && (
        <span
          role="alert"
          className="absolute top-full left-0 z-20 mt-1 rounded-sm bg-surface-inverse px-2 py-1 text-caption font-normal whitespace-nowrap text-text-inverse"
        >
          {error}
        </span>
      )}
    </span>
  );
}

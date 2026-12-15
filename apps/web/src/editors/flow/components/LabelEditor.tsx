import { type KeyboardEvent, useRef, useState } from 'react';
import { useFocusWhenShown } from '@/editors/flow/hooks/use-focus-when-shown';
import { FlowKey } from '@/editors/flow/hooks/use-flow-keys';
import { cx } from '@/ui';

export interface LabelEditorProps {
  label: string;
  initial: string;
  onDone: (value: string | null) => void;
  /** 처음에 글 전체를 고른다(이름 고치기). 아니면 커서를 끝에 둔다(바로 타자) */
  selectAll?: boolean;
  className?: string;
}

/** 그 자리 편집(FL-6): Enter 확정 · Shift+Enter 줄바꿈 · Esc 취소. 바깥을 누르면 확정 */
export function LabelEditor({
  label,
  initial,
  onDone,
  selectAll = false,
  className,
}: LabelEditorProps) {
  const [value, setValue] = useState(initial);
  const done = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useFocusWhenShown(field);
  const finish = (result: string | null) => {
    if (!done.current) {
      done.current = true;
      onDone(result);
    }
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    event.stopPropagation();
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === FlowKey.Enter && !event.shiftKey) {
      event.preventDefault();
      finish(value);
    } else if (event.key === FlowKey.Escape) {
      finish(null);
    }
  };
  return (
    <textarea
      ref={field}
      aria-label={label}
      rows={1}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => finish(value)}
      onFocus={(event) => {
        const box = event.currentTarget;
        box.setSelectionRange(
          selectAll ? 0 : box.value.length,
          box.value.length,
        );
      }}
      className={cx(
        'nodrag nopan nowheel field-sizing-content resize-none bg-transparent text-inherit outline-none',
        className,
      )}
    />
  );
}

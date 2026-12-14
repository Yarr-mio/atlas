import { type KeyboardEvent, useState } from 'react';

const ENTER = 'Enter';
const ESCAPE = 'Escape';

export interface ColumnTitleInputProps {
  title: string;
  onCommit: (title: string) => void;
  onCancel: () => void;
}

/** 열 이름 변경 입력칸(POL-25). Enter · 다른 곳 누르기로 저장, Esc로 취소 */
export function ColumnTitleInput({
  title,
  onCommit,
  onCancel,
}: ColumnTitleInputProps) {
  const [value, setValue] = useState(title);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === ENTER) {
      event.preventDefault();
      onCommit(value);
    } else if (event.key === ESCAPE) {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    }
  };

  return (
    <input
      aria-label="열 이름"
      autoFocus
      value={value}
      onChange={(event) => setValue(event.currentTarget.value)}
      onKeyDown={handleKeyDown}
      onBlur={() => onCommit(value)}
      onPointerDown={(event) => event.stopPropagation()}
      className="nodrag nopan w-full min-w-0 rounded-sm bg-surface px-1 text-caption text-text outline-none ring-1 ring-border-focus"
    />
  );
}

import { type KeyboardEvent, useState } from 'react';

/** 너비 칸에서 방향키 한 번에 바뀌는 너비(PRD-13) */
export const IMAGE_WIDTH_STEP = 8;

const Key = { Up: 'ArrowUp', Down: 'ArrowDown', Enter: 'Enter' } as const;

export interface ImageWidthInputProps {
  width: number;
  onCommit: (width: number) => void;
}

/** 이미지 너비 입력(PRD-13): 방향키는 8px씩 바로, 직접 친 값은 Enter · 칸을 떠날 때 넣는다 */
export function ImageWidthInput({ width, onCommit }: ImageWidthInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = (value: number) => {
    setDraft(null);
    if (Number.isFinite(value)) {
      onCommit(value);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === Key.Up || event.key === Key.Down) {
      event.preventDefault();
      commit(width + (event.key === Key.Up ? 1 : -1) * IMAGE_WIDTH_STEP);
    } else if (event.key === Key.Enter && draft !== null) {
      commit(Number(draft));
    }
  };

  return (
    <label className="flex items-center gap-1 px-1 text-caption text-text-secondary">
      너비
      <input
        type="number"
        aria-label="이미지 너비"
        className="h-7 w-16 rounded-sm border border-border px-1 text-body-sm text-text"
        value={draft ?? String(Math.round(width))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => draft !== null && commit(Number(draft))}
        onKeyDown={onKeyDown}
      />
      px
    </label>
  );
}

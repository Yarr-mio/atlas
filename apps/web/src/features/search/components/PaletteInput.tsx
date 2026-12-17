import { Search } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { Kbd } from '@/features/search/components/PaletteFooter';

export interface PaletteInputProps {
  listId: string;
  activeOptionId: string | undefined;
  value: string;
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/** 팔레트 검색칸. 고른 줄은 aria-activedescendant로 알린다 */
export function PaletteInput({
  listId,
  activeOptionId,
  value,
  onChange,
  onKeyDown,
}: PaletteInputProps) {
  return (
    <div className="flex h-13 items-center gap-2.5 border-b border-border-subtle px-4">
      <Search aria-hidden className="size-5 shrink-0 text-icon-subtle" />
      <input
        autoFocus
        role="combobox"
        aria-label="검색어"
        aria-expanded
        aria-controls={listId}
        aria-activedescendant={activeOptionId}
        placeholder="문서, 항목, 명령 검색"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        className="min-w-0 flex-1 bg-transparent text-body-lg text-text outline-none placeholder:text-text-placeholder"
      />
      <Kbd>Esc</Kbd>
    </div>
  );
}

import type { CellFormatOption } from '@polaris/doc-model';
import { type KeyboardEvent, useState } from 'react';
import {
  type CellFormatChoice,
  filterCellFormats,
  type SlashQuery,
  slashQueryAt,
  withoutSlash,
} from '@/editors/policy/cell-format-options';

const Key = {
  Down: 'ArrowDown',
  Up: 'ArrowUp',
  Enter: 'Enter',
  Escape: 'Escape',
} as const;

export interface SlashMenuInput {
  value: string;
  onChange: (value: string) => void;
  onFormat: (option: CellFormatOption) => void;
}

/** 셀 입력칸의 `/` 서식 메뉴 상태: 열기 · 걸러내기 · 방향키 · 고르기 */
export function useSlashMenu({ value, onChange, onFormat }: SlashMenuInput) {
  const [slash, setSlash] = useState<SlashQuery | null>(null);
  const [active, setActive] = useState(0);
  const choices = slash ? filterCellFormats(slash.query) : [];

  const track = (text: string, caret: number) => {
    setSlash(slashQueryAt(text, caret));
    setActive(0);
  };

  const choose = (choice: CellFormatChoice) => {
    if (slash) {
      onChange(withoutSlash(value, slash));
    }
    onFormat(choice.option);
    setSlash(null);
  };

  /** 메뉴가 처리한 키면 true */
  const handleKey = (event: KeyboardEvent<HTMLElement>): boolean => {
    if (!slash) {
      return false;
    }
    const step = { [Key.Down]: 1, [Key.Up]: -1 }[event.key];
    if (step !== undefined && choices.length > 0) {
      setActive(
        (current) => (current + step + choices.length) % choices.length,
      );
    } else if (event.key === Key.Enter) {
      const choice = choices[active];
      if (choice) {
        choose(choice);
      } else {
        setSlash(null);
      }
    } else if (event.key === Key.Escape) {
      setSlash(null);
    } else {
      return false;
    }
    event.preventDefault();
    event.stopPropagation();
    return true;
  };

  return { open: slash !== null, choices, active, track, choose, handleKey };
}

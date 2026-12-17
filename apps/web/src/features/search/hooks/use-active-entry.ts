import { type KeyboardEvent, useState } from 'react';
import type { PaletteEntry } from '@/features/search/lib/palette-entries';

const Key = {
  Down: 'ArrowDown',
  Up: 'ArrowUp',
  Enter: 'Enter',
} as const;

/**
 * 팔레트에서 지금 고른 줄(Command/Item State=Selected). ↑↓로 옮기고 Enter로 연다.
 * 목록이 바뀌면 같은 id의 줄을 이어서 고르고, 없으면 첫 줄로 돌아간다. canOpen이 아니면 Enter를 무시한다
 */
export function useActiveEntry(
  entries: readonly PaletteEntry[],
  onOpen: (entry: PaletteEntry) => void,
  canOpen: boolean,
) {
  const [activeId, setActiveId] = useState<string>();
  const found = entries.findIndex((entry) => entry.id === activeId);
  const index = found === -1 ? 0 : found;
  const active = entries[index];

  const move = (step: number) => {
    if (entries.length === 0) {
      return;
    }
    const next = (index + step + entries.length) % entries.length;
    setActiveId(entries[next]?.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === Key.Down || event.key === Key.Up) {
      event.preventDefault();
      move(event.key === Key.Down ? 1 : -1);
    }
    if (event.key === Key.Enter) {
      event.preventDefault();
      if (canOpen && active) {
        onOpen(active);
      }
    }
  };

  return { activeId: active?.id, setActiveId, onKeyDown };
}

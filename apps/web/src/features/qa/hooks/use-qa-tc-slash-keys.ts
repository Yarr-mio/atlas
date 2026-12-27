import { useRef, useState, type KeyboardEvent } from 'react';
import {
  qaTcSlashBestIndex,
  type QaTcSlashItem,
} from '@/features/qa/lib/qa-tc-slash';
import { isComposingKey } from '@/shared/composing-key';
import { MENU_KEY, nextMenuIndex } from '@/ui/menu-navigation';

const ENTER_KEY = 'Enter';
const ESCAPE_KEY = 'Escape';

interface SlashKeyOptions {
  open: boolean;
  query: string;
  items: readonly QaTcSlashItem[];
  onChoose: (item: QaTcSlashItem) => void;
  onDismiss: () => void;
}

/** `/` 메뉴의 방향키 이동, Enter 선택, Esc 닫기 */
export function useQaTcSlashKeys(options: SlashKeyOptions) {
  const { open, query, items, onChoose, onDismiss } = options;
  const [cursor, setCursor] = useState({ query, index: -1 });
  const composedEnter = useRef(false);
  const moved = cursor.query === query && items[cursor.index] !== undefined;
  const active = moved ? cursor.index : qaTcSlashBestIndex(items, query);
  const setActive = (index: number) => setCursor({ query, index });

  const choose = () => {
    const item = items[active];
    if (item) {
      onChoose(item);
    }
  };

  const actionOf = (event: KeyboardEvent): (() => void) | null => {
    const { key } = event;
    if (key === ESCAPE_KEY) {
      return onDismiss;
    }
    if (items.length === 0) {
      return null;
    }
    if (key === MENU_KEY.down || key === MENU_KEY.up) {
      return () => setActive(nextMenuIndex(active, items.length, key));
    }
    return key === ENTER_KEY && !event.shiftKey ? choose : null;
  };

  return {
    active,
    setActive,
    handlers: {
      onKeyDownCapture: (event: KeyboardEvent) => {
        const composing = isComposingKey(event);
        composedEnter.current = open && composing && event.key === ENTER_KEY;
        const action = open && !composing ? actionOf(event) : null;
        if (!action) {
          return;
        }
        // 상세 패널까지 함께 닫히거나 줄바꿈되는 것 방지
        event.preventDefault();
        event.stopPropagation();
        action();
      },
      // 조합을 끝내는 Enter 뒤 일반 Enter를 다시 보내지 않는 브라우저용
      onKeyUpCapture: (event: KeyboardEvent) => {
        if (event.key !== ENTER_KEY || !composedEnter.current) {
          return;
        }
        composedEnter.current = false;
        if (open) {
          choose();
        }
      },
    },
  };
}

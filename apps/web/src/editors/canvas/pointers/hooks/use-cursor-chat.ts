import { CURSOR_CHAT_FIELD, CursorChat } from '@polaris/schema';
import { useCallback, useEffect } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import { CURSOR_CHAT_VISIBLE_MS } from '@/editors/canvas/pointers/lib/pointer-config';
import { useExpiringState } from '@/shared/use-expiring-state';

export interface OwnCursorChat {
  /** 지금 보이는 내 한마디 */
  readonly said: CursorChat | undefined;
  /** 한마디를 보낸다. 앞 말이 있으면 바꾸고, 빈 글은 보내지 않는다 */
  readonly say: (text: string) => void;
}

/** 내 커서챗(CM-10). awareness에만 싣고 15초 뒤 내린다. 문서 · DB에는 남기지 않는다 */
export function useCursorChat(awareness: Awareness): OwnCursorChat {
  const [said, setSaid] = useExpiringState<CursorChat>(CURSOR_CHAT_VISIBLE_MS);
  useEffect(() => {
    if (said) {
      awareness.setLocalStateField(CURSOR_CHAT_FIELD, said);
      return () => awareness.setLocalStateField(CURSOR_CHAT_FIELD, null);
    }
    return undefined;
  }, [awareness, said]);
  const say = useCallback(
    (text: string) => {
      const chat = CursorChat.safeParse({ id: crypto.randomUUID(), text });
      if (chat.success) {
        setSaid(chat.data);
      }
    },
    [setSaid],
  );
  return { said, say };
}

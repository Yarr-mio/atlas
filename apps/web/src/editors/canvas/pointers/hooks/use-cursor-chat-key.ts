import { type RefObject, useEffect, useRef } from 'react';
import { isCanvasKey } from '@/editors/canvas/lib/canvas-key';

const CURSOR_CHAT_KEY = '/';

export interface CursorChatKeyInput {
  /** 키를 받을 캔버스 */
  readonly scope: RefObject<Element | null>;
  /** 지금 열 수 있는지(포인터가 캔버스 위 · 바로 타자 중이 아님) */
  readonly canOpen: () => boolean;
  readonly open: () => void;
}

/**
 * 입력칸 · 열린 창 밖에서 `/`를 누르면 커서챗을 연다(CM-10). 편집기 단축키보다 먼저(capture) 받아
 * 처리한 키는 막는다(흐름의 "빈 캔버스에서 바로 타자"가 같은 `/`로 글 상자를 열지 않게, FL-5)
 */
export function useCursorChatKey(input: CursorChatKeyInput): void {
  const { scope } = input;
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === CURSOR_CHAT_KEY &&
        isCanvasKey(event, scope.current) &&
        latest.current.canOpen()
      ) {
        event.preventDefault();
        latest.current.open();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [scope]);
}

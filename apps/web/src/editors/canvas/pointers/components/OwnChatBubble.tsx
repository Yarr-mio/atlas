import { useSyncExternalStore } from 'react';
import { PointerBubble } from '@/editors/canvas/pointers/components/PointerBubble';
import type { OwnPointer } from '@/editors/canvas/pointers/lib/own-pointer';

export const OWN_CHAT_TEST_ID = 'canvas-own-chat';

export interface OwnChatBubbleProps {
  pointer: OwnPointer;
  text: string;
}

/** 내가 보낸 한마디. 팀원 화면처럼 포인터를 따라다니고 캔버스를 벗어나면 숨는다 */
export function OwnChatBubble({ pointer, text }: OwnChatBubbleProps) {
  const spot = useSyncExternalStore(pointer.subscribe, pointer.current);
  return spot ? (
    <PointerBubble at={spot.local}>
      <p
        data-testid={OWN_CHAT_TEST_ID}
        className="max-w-60 rounded-control bg-surface-inverse px-2.5 py-1 text-body-sm text-text-inverse wrap-anywhere"
      >
        {text}
      </p>
    </PointerBubble>
  ) : null;
}

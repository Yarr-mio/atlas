import { type RefObject, useCallback, useState } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import { CursorChatInput } from '@/editors/canvas/pointers/components/CursorChatInput';
import { OwnChatBubble } from '@/editors/canvas/pointers/components/OwnChatBubble';
import { useCursorChat } from '@/editors/canvas/pointers/hooks/use-cursor-chat';
import { useCursorChatKey } from '@/editors/canvas/pointers/hooks/use-cursor-chat-key';
import type { OwnPointer } from '@/editors/canvas/pointers/lib/own-pointer';

export interface CursorChatLayerProps {
  scope: RefObject<Element | null>;
  pointer: OwnPointer;
  awareness: Awareness;
  isTyping: (() => boolean) | undefined;
}

/** 내 커서챗(CM-10): `/`로 여는 입력 말풍선, 보낸 뒤에는 15초 동안 내 한마디 */
export function CursorChatLayer({
  scope,
  pointer,
  awareness,
  isTyping,
}: CursorChatLayerProps) {
  const [writing, setWriting] = useState(false);
  const { said, say } = useCursorChat(awareness);
  const close = useCallback(() => setWriting(false), []);
  useCursorChatKey({
    scope,
    canOpen: () => pointer.current() !== null && !isTyping?.(),
    open: () => setWriting(true),
  });
  if (writing) {
    return <CursorChatInput pointer={pointer} onSend={say} onClose={close} />;
  }
  return said ? <OwnChatBubble pointer={pointer} text={said.text} /> : null;
}

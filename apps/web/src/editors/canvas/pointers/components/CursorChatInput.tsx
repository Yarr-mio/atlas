import { CURSOR_CHAT_MAX_LENGTH } from '@polaris/schema';
import {
  type KeyboardEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useFocusWhenShown } from '@/editors/canvas/hooks/use-focus-when-shown';
import { PointerBubble } from '@/editors/canvas/pointers/components/PointerBubble';
import type { OwnPointer } from '@/editors/canvas/pointers/lib/own-pointer';
import { isComposingKey } from '@/shared/composing-key';

const Key = { Enter: 'Enter', Escape: 'Escape' } as const;
const LABEL = '한마디 남기기';

export interface CursorChatInputProps {
  pointer: OwnPointer;
  onSend: (text: string) => void;
  onClose: () => void;
}

/** 포인터 옆 "한마디 남기기" 입력 말풍선(CM+5). Enter로 보내고 Esc · 다른 곳 누르기로 닫는다 */
export function CursorChatInput({
  pointer,
  onSend,
  onClose,
}: CursorChatInputProps) {
  const spot = useSyncExternalStore(pointer.subscribe, pointer.last);
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useFocusWhenShown(input);

  const onKeyDown = (event: KeyboardEvent) => {
    // 편집기 단축키 · 문서 실행 취소(⌘Z)가 말풍선 안에서 친 키를 받지 않게 한다
    event.stopPropagation();
    if (isComposingKey(event)) {
      return;
    }
    if (event.key === Key.Enter) {
      event.preventDefault();
      onSend(text);
      onClose();
    } else if (event.key === Key.Escape) {
      event.preventDefault();
      onClose();
    }
  };

  return spot ? (
    <PointerBubble at={spot.local}>
      <input
        ref={input}
        aria-label={LABEL}
        placeholder={LABEL}
        value={text}
        maxLength={CURSOR_CHAT_MAX_LENGTH}
        onChange={(event) => setText(event.currentTarget.value)}
        onKeyDown={onKeyDown}
        onBlur={onClose}
        onPointerDown={(event) => event.stopPropagation()}
        className="nodrag nopan nowheel pointer-events-auto w-60 rounded-control bg-surface px-2.5 py-1.5 text-body-sm text-text shadow-popover ring-1 ring-border-focus outline-none placeholder:text-text-tertiary"
      />
    </PointerBubble>
  ) : null;
}

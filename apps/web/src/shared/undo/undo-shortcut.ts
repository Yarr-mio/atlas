import { TEXT_FIELD_SELECTOR } from '@/shared/editor-target';

export const UndoAction = {
  Undo: 'undo',
  Redo: 'redo',
} as const;
export type UndoAction = (typeof UndoAction)[keyof typeof UndoAction];

const UNDO_KEY = 'z';

type ShortcutEvent = Pick<
  KeyboardEvent,
  'key' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'isComposing'
>;

/** ⌘Z / Ctrl+Z → 되돌리기, ⌘⇧Z / Ctrl+Shift+Z → 다시 하기(C-10). 한글 조합 중에는 무시 */
export function undoActionOf(event: ShortcutEvent): UndoAction | null {
  if (
    event.isComposing ||
    event.altKey ||
    !(event.metaKey || event.ctrlKey) ||
    event.key.toLowerCase() !== UNDO_KEY
  ) {
    return null;
  }
  return event.shiftKey ? UndoAction.Redo : UndoAction.Undo;
}


// 리뷰(2026-12-17): 글자 칸 선택자를 shared/editor-target 하나로 모았다
/** 문서 밖 입력칸(검색 · 설정 창 등)은 브라우저 기본 되돌리기를 그대로 쓴다 */
export function isOutsideTextField(
  target: EventTarget | null,
  scope: Element | null,
): boolean {
  if (!(target instanceof Element) || !target.closest(TEXT_FIELD_SELECTOR)) {
    return false;
  }
  return !scope?.contains(target);
}

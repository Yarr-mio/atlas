import type { KeyboardEvent } from 'react';
import { undoActionOf } from '@/shared/undo';

export const QaTcUndoAction = {
  Undo: 'undo',
  Redo: 'redo',
} as const;
export type QaTcUndoAction =
  (typeof QaTcUndoAction)[keyof typeof QaTcUndoAction];

export const QaTcKey = {
  enter: 'Enter',
  tab: 'Tab',
  escape: 'Escape',
  delete: 'Delete',
  backspace: 'Backspace',
  f2: 'F2',
  process: 'Process',
} as const;

const CODE = {
  fill: 'KeyD',
  undo: 'KeyZ',
  redo: 'KeyY',
} as const;

const IME_KEY_CODE = 229;

type KeyEvent = Pick<
  KeyboardEvent,
  'key' | 'code' | 'keyCode' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'
> & {
  nativeEvent: Pick<globalThis.KeyboardEvent, 'isComposing'> &
    Parameters<typeof undoActionOf>[0];
};

export function isComposingKey(event: KeyEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === IME_KEY_CODE;
}

export function hasModifier(event: KeyEvent): boolean {
  return (event.metaKey || event.ctrlKey) && !event.altKey;
}

function matches(event: KeyEvent, code: string, key: string): boolean {
  return event.code === code || event.key.toLowerCase() === key;
}

/** 실행 취소와 다시 실행, 한글 자판의 event.code와 Ctrl+Y 포함 */
export function undoShortcut(event: KeyEvent): QaTcUndoAction | null {
  if (isComposingKey(event) || !hasModifier(event)) {
    return null;
  }
  if (matches(event, CODE.undo, 'z')) {
    return event.shiftKey ? QaTcUndoAction.Redo : QaTcUndoAction.Undo;
  }
  if (event.ctrlKey && !event.metaKey && !event.shiftKey) {
    if (matches(event, CODE.redo, 'y')) {
      return QaTcUndoAction.Redo;
    }
  }
  return undoActionOf(event.nativeEvent);
}

export function isFillShortcut(event: KeyEvent): boolean {
  return (
    hasModifier(event) && !event.shiftKey && matches(event, CODE.fill, 'd')
  );
}

export function navigationDelta(
  event: Pick<KeyEvent, 'key' | 'shiftKey'>,
): { row: number; col: number } | null {
  if (event.key === QaTcKey.tab) {
    return { row: 0, col: event.shiftKey ? -1 : 1 };
  }
  if (event.key === QaTcKey.enter && !event.shiftKey) {
    return { row: 1, col: 0 };
  }
  return null;
}

export function isClearKey(key: string): boolean {
  return key === QaTcKey.delete || key === QaTcKey.backspace;
}

export function startsTyping(event: KeyEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return false;
  }
  return event.key.length === 1 || event.key === QaTcKey.process;
}

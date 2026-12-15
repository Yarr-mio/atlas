import type { KeyboardEvent } from 'react';

const ARROWS: ReadonlySet<string> = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);
const DELETE_KEYS: ReadonlySet<string> = new Set(['Delete', 'Backspace']);
const ESCAPE = 'Escape';
const TEXT_FIELD = 'input, textarea, [contenteditable="true"]';

function inTextField(target: EventTarget): boolean {
  return target instanceof Element && target.closest(TEXT_FIELD) !== null;
}

/**
 * 표 격자 키: Delete · Backspace로 선택을 지우고(POL-23), Esc로 선택을 푼다.
 * 방향키는 캔버스로 올려 보내지 않는다(표 이동은 제목을 고른 뒤에만, POL-3)
 */
export function gridKeyHandler(remove: (() => void) | null, clear: () => void) {
  return (event: KeyboardEvent<HTMLElement>) => {
    if (inTextField(event.target)) {
      return;
    }
    if (ARROWS.has(event.key)) {
      event.stopPropagation();
    } else if (DELETE_KEYS.has(event.key) && remove) {
      event.preventDefault();
      event.stopPropagation();
      remove();
    } else if (event.key === ESCAPE) {
      clear();
    }
  };
}

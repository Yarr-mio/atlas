import { type RefObject, useEffect, useRef } from 'react';

const TEXT_FIELD_SELECTOR = 'input, textarea, select, [contenteditable]';
const OPEN_DIALOG_SELECTOR = 'dialog[open]';

export const FlowKey = {
  Escape: 'Escape',
  Delete: 'Delete',
  Backspace: 'Backspace',
  Rename: 'F2',
  Enter: 'Enter',
} as const;

/** 처리했으면 true(브라우저 기본 동작을 막는다) */
export interface FlowKeyActions {
  readonly escape: () => void;
  readonly remove: () => boolean;
  readonly rename: () => boolean;
  readonly enter: () => boolean;
  /** 빈 캔버스에서 바로 타자(FL-5): 친 글자(한글 조합 시작이면 빈 글) */
  readonly type: (char: string) => boolean;
}

const isPrintable = (event: KeyboardEvent): boolean =>
  event.key.length === 1 &&
  event.key.trim() !== '' &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.altKey;

const KEY_DOWN = 'keydown';
const COMPOSITION_START = 'compositionstart';
/** 한글 조합은 첫 키에 글자가 없으므로 빈 글로 입력칸을 열어 포커스를 옮긴다 */
const COMPOSING_TEXT = '';

/** 이 편집기 안(또는 아무것도 잡지 않은 화면)에서 입력칸 · 창 밖으로 온 입력인지 */
function isCanvasTarget(target: EventTarget | null, scope: Element | null) {
  if (!(target instanceof Element)) {
    return false;
  }
  if (
    target.closest(TEXT_FIELD_SELECTOR) ||
    document.querySelector(OPEN_DIALOG_SELECTOR)
  ) {
    return false;
  }
  return target === document.body || scope?.contains(target) === true;
}

const isCanvasKey = (event: KeyboardEvent, scope: Element | null): boolean =>
  !event.isComposing && isCanvasTarget(event.target, scope);

function handled(event: KeyboardEvent, actions: FlowKeyActions): boolean {
  switch (event.key) {
    case FlowKey.Escape:
      actions.escape();
      return false;
    case FlowKey.Delete:
    case FlowKey.Backspace:
      return actions.remove();
    case FlowKey.Rename:
      return actions.rename();
    case FlowKey.Enter:
      return actions.enter();
    default:
      return isPrintable(event) && actions.type(event.key);
  }
}

/**
 * 캔버스 단축키(FL-5 · 6 · 11 · 15). 입력칸 · 창 안에서 친 키는 건드리지 않는다.
 * 한글은 첫 키가 조합 키라 글자가 없으므로 조합 시작(compositionstart)에서 바로 타자를 연다
 */
export function useFlowKeys(
  scope: RefObject<Element | null>,
  actions: FlowKeyActions,
): void {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  }, [actions]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !isCanvasKey(event, scope.current)) {
        return;
      }
      if (handled(event, latest.current)) {
        event.preventDefault();
      }
    };
    const onCompositionStart = (event: CompositionEvent) => {
      if (isCanvasTarget(event.target, scope.current)) {
        latest.current.type(COMPOSING_TEXT);
      }
    };
    window.addEventListener(KEY_DOWN, onKeyDown);
    window.addEventListener(COMPOSITION_START, onCompositionStart);
    return () => {
      window.removeEventListener(KEY_DOWN, onKeyDown);
      window.removeEventListener(COMPOSITION_START, onCompositionStart);
    };
  }, [scope]);
}

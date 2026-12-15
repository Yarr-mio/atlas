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
  /** 빈 캔버스에서 바로 타자(FL-5): 친 글자 */
  readonly type: (char: string) => boolean;
}

const isPrintable = (event: KeyboardEvent): boolean =>
  event.key.length === 1 &&
  event.key.trim() !== '' &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.altKey;

/** 이 편집기 안(또는 아무것도 잡지 않은 화면)에서 입력칸 · 창 밖으로 친 키인지 */
function isCanvasKey(event: KeyboardEvent, scope: Element | null): boolean {
  const target = event.target;
  if (!(target instanceof Element) || event.isComposing) {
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

/** 캔버스 단축키(FL-5 · 6 · 11 · 15). 입력칸 · 창 안에서 친 키는 건드리지 않는다 */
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
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scope]);
}

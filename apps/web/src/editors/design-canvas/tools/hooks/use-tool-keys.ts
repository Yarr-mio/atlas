import { type RefObject, useEffect, useRef } from 'react';
import {
  DesignTool,
  DISABLED_TOOLS,
} from '@/editors/design-canvas/tools/lib/design-tools';

const TEXT_FIELD_SELECTOR = 'input, textarea, select, [contenteditable]';
const OPEN_DIALOG_SELECTOR = 'dialog[open], [popover]:popover-open';

const Key = {
  Escape: 'Escape',
  Enter: 'Enter',
  Space: 'Space',
} as const;

/**
 * 물리 키(event.code) → 도구. 한글 입력 상태여도 같은 자리 키로 바뀐다(CV-1).
 * L은 Shift와 함께면 화살표
 */
const CODE_TOOL: Readonly<Record<string, DesignTool>> = {
  KeyV: DesignTool.Select,
  KeyH: DesignTool.Hand,
  KeyF: DesignTool.Frame,
  KeyR: DesignTool.Rectangle,
  KeyO: DesignTool.Ellipse,
  KeyD: DesignTool.Diamond,
  KeyL: DesignTool.Line,
  KeyA: DesignTool.Arrow,
  KeyP: DesignTool.Freehand,
  KeyT: DesignTool.Text,
  KeyN: DesignTool.Pin,
  KeyC: DesignTool.Comment,
};
const SHIFT_LINE = 'KeyL';

export interface ToolKeyActions {
  readonly choose: (tool: DesignTool) => void;
  readonly escape: () => void;
  /** 고른 텍스트 고치기(CV-5). 고쳤으면 true */
  readonly enter: () => boolean;
  readonly holdHand: (held: boolean) => void;
}

/** 이 편집기 안(또는 아무것도 잡지 않은 화면)에서 입력칸 · 창 · 메뉴 밖으로 온 키인지 */
function isCanvasKey(event: KeyboardEvent, scope: Element | null): boolean {
  const { target } = event;
  if (!(target instanceof Element) || event.metaKey || event.ctrlKey) {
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

function toolOf(event: KeyboardEvent): DesignTool | undefined {
  if (event.altKey) {
    return undefined;
  }
  if (event.shiftKey) {
    return event.code === SHIFT_LINE ? DesignTool.Arrow : undefined;
  }
  return CODE_TOOL[event.code];
}

function handled(event: KeyboardEvent, actions: ToolKeyActions): boolean {
  if (event.key === Key.Escape) {
    actions.escape();
    return false;
  }
  if (event.key === Key.Enter && !event.shiftKey) {
    return actions.enter();
  }
  const tool = toolOf(event);
  if (tool === undefined || DISABLED_TOOLS.has(tool)) {
    return false;
  }
  actions.choose(tool);
  return true;
}

/** 도구 단축키(CV-1): 글자 키로 도구, Space를 누르는 동안 손, Esc로 도구 취소, Enter로 텍스트 고치기 */
export function useToolKeys(
  scope: RefObject<Element | null>,
  actions: ToolKeyActions,
): void {
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  }, [actions]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isCanvasKey(event, scope.current)) {
        return;
      }
      if (event.code === Key.Space) {
        // React Flow도 Space(화면 이동 키)를 먼저 처리하므로 처리됨 표시와 상관없이 손으로 바꾼다
        event.preventDefault();
        latest.current.holdHand(true);
        return;
      }
      if (event.defaultPrevented || event.repeat) {
        return;
      }
      if (handled(event, latest.current)) {
        event.preventDefault();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === Key.Space) {
        latest.current.holdHand(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [scope]);
}

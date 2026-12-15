import type { ScreenNodeView } from '@polaris/doc-model';
import { type RefObject, useEffect, useRef } from 'react';
import { isCanvasKey } from '@/editors/design-canvas/selection/hooks/canvas-key';
import { topSelected } from '@/editors/design-canvas/selection/lib/geometry';
import {
  movePreview,
  nudgeOf,
} from '@/editors/design-canvas/selection/lib/move';
import type { Preview } from '@/editors/design-canvas/selection/lib/preview';
import { selectAllAtLevel } from '@/editors/design-canvas/selection/lib/select-all';
import {
  childrenOf,
  parentsOf,
} from '@/editors/design-canvas/selection/lib/pick';

const SELECT_ALL_CODE = 'KeyA';
const ESCAPE = 'Escape';
const ENTER = 'Enter';

export interface SelectionKeysInput {
  nodes: readonly ScreenNodeView[];
  selectedIds: ReadonlySet<string>;
  setSelected: (ids: ReadonlySet<string>) => void;
  commit: (preview: Preview) => void;
  /** 선택 도구일 때만 방향키로 옮긴다 */
  active: boolean;
}

const NONE: ReadonlySet<string> = new Set();

/** Enter는 고른 그룹 · 프레임의 자식 모두, Shift+Enter는 부모(CV-11). 바뀌었으면 true */
function stepLevel(input: SelectionKeysInput, out: boolean): boolean {
  const { nodes, selectedIds, setSelected } = input;
  const next = out
    ? parentsOf(new Map(nodes.map((node) => [node.id, node])), selectedIds)
    : childrenOf(nodes, selectedIds);
  if (next) {
    setSelected(next);
  }
  return next !== undefined;
}

/** 방향키로 고른 것을 옮긴다(선택 도구일 때만). 옮겼으면 true */
function nudge(event: KeyboardEvent, input: SelectionKeysInput): boolean {
  const { nodes, selectedIds, commit, active } = input;
  const step = nudgeOf(event.key, event.shiftKey);
  if (!active || !step || selectedIds.size === 0) {
    return false;
  }
  commit(movePreview(topSelected(nodes, selectedIds), step));
  return true;
}

function handled(event: KeyboardEvent, input: SelectionKeysInput): boolean {
  const { nodes, selectedIds, setSelected, active } = input;
  if ((event.metaKey || event.ctrlKey) && event.code === SELECT_ALL_CODE) {
    setSelected(selectAllAtLevel(nodes, selectedIds));
    return true;
  }
  if (event.key === ESCAPE && selectedIds.size > 0) {
    setSelected(NONE);
    return false;
  }
  if (event.key === ENTER && active) {
    return stepLevel(input, event.shiftKey);
  }
  return nudge(event, input);
}

/**
 * 고르기 단축키(CV-11 · 12): Enter 안쪽 · Shift+Enter 부모, 방향키 1px · Shift+방향키 10px 옮기기(누를 때마다 ⌘Z 한 번), ⌘/Ctrl+A 같은 단계 전체,
 * Esc 선택 해제. 입력칸 · 레이어 트리 · 창 안 키는 건드리지 않는다
 */
export function useSelectionKeys(
  scope: RefObject<Element | null>,
  input: SelectionKeysInput,
): void {
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  });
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

import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import { type RefObject, useEffect, useRef, useState } from 'react';
import type { CanvasView } from '@/editors/canvas';
import { selectableOf } from '@/editors/design-canvas/selection';

/** 우클릭 메뉴(CV-20) 자리 */
export interface ContextMenuAt {
  /** 화면 점(메뉴를 띄울 곳) */
  readonly client: ScreenPoint;
  /** 캔버스 점(여기에 붙여넣기) */
  readonly canvas: ScreenPoint;
  /** 노드 위에서 열었다(편집 명령), 아니면 빈 곳(붙여넣기 · 전체 선택) */
  readonly onNode: boolean;
}

const FLOW_SELECTOR = '.react-flow';
const PANEL_SELECTOR = '.react-flow__panel';
const NODE_SELECTOR = '.react-flow__node';
const NODE_ID_ATTRIBUTE = 'data-id';

export interface ContextMenuInput {
  readonly nodes: readonly ScreenNodeView[];
  readonly selectedIds: ReadonlySet<string>;
  readonly setSelected: (ids: ReadonlySet<string>) => void;
  readonly viewRef: RefObject<CanvasView | null>;
}

/** 캔버스 바탕 · 노드 위 우클릭이면 누른 요소. 위 막대 · 도구 모음 · 캔버스 밖이면 null */
function canvasTarget(event: Event): Element | null {
  const { target } = event;
  return target instanceof Element &&
    target.closest(FLOW_SELECTOR) &&
    !target.closest(PANEL_SELECTOR)
    ? target
    : null;
}

/** 누른 노드 → 고를 노드(그룹 안은 그룹). 빈 곳이면 null */
function pickedAt(target: Element, nodes: readonly ScreenNodeView[]) {
  const id = target.closest(NODE_SELECTOR)?.getAttribute(NODE_ID_ATTRIBUTE);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return id && byId.has(id) ? selectableOf(byId, id) : null;
}

/**
 * 캔버스 우클릭을 받아 메뉴 자리를 정한다. 고르지 않은 노드를 누르면 그것을 고른다(그룹 안은 그룹, 고르기와 같다).
 * 위 막대 · 도구 모음은 브라우저 메뉴 그대로
 */
export function useCanvasContextMenu(
  scope: RefObject<Element | null>,
  input: ContextMenuInput,
) {
  const [menu, setMenu] = useState<ContextMenuAt | null>(null);
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  });
  useEffect(() => {
    const root = scope.current;
    const onContextMenu = (event: Event) => {
      const target = canvasTarget(event);
      if (!(event instanceof MouseEvent) || !target) {
        return;
      }
      event.preventDefault();
      const { nodes, selectedIds, setSelected, viewRef } = latest.current;
      const picked = pickedAt(target, nodes);
      if (picked && !selectedIds.has(picked)) {
        setSelected(new Set([picked]));
      }
      const client = { x: event.clientX, y: event.clientY };
      setMenu({
        client,
        canvas: viewRef.current?.toCanvasPoint(client) ?? client,
        onNode: picked !== null,
      });
    };
    root?.addEventListener('contextmenu', onContextMenu);
    return () => root?.removeEventListener('contextmenu', onContextMenu);
  }, [scope]);
  return { menu, close: () => setMenu(null) };
}

import type { ScreenNodePlace, ScreenNodeView } from '@polaris/doc-model';
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useRef,
  useState,
} from 'react';
import { DRAG_START_DISTANCE } from '@/editors/design-canvas/lib/drag-start';
import {
  canContainLayers,
  type LayerDropTarget,
  layerDropPlace,
  layerDropPosition,
} from '@/editors/design-canvas/layers/lib/layer-drop';
import type { LayerRow } from '@/editors/design-canvas/layers/lib/layer-rows';

/** 행마다 붙이는 노드 id 속성. 끄는 동안 포인터 아래 행을 찾는다 */
export const LAYER_ROW_ATTR = 'data-layer-id';
const MAIN_BUTTON = 0;

export interface LayerDrop {
  readonly target: LayerDropTarget;
  readonly place: ScreenNodePlace;
}

interface Press {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

function rowAt(x: number, y: number): HTMLElement | null {
  return (
    document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>(`[${LAYER_ROW_ATTR}]`) ?? null
  );
}

function dropAt(
  event: ReactPointerEvent,
  dragged: string,
  nodes: readonly ScreenNodeView[],
  rows: readonly LayerRow[],
): LayerDrop | null {
  const element = rowAt(event.clientX, event.clientY);
  const row = rows.find(
    (r) => r.node.id === element?.getAttribute(LAYER_ROW_ATTR),
  );
  if (!element || !row) {
    return null;
  }
  const box = element.getBoundingClientRect();
  const target = {
    id: row.node.id,
    position: layerDropPosition(
      (event.clientY - box.top) / box.height,
      canContainLayers(row.node),
    ),
  };
  const expanded = row.hasChildren && !row.collapsed;
  const place = layerDropPlace({ nodes, dragged, target, expanded });
  return place ? { target, place } : null;
}

const moved = (press: Press, event: ReactPointerEvent) =>
  Math.hypot(event.clientX - press.x, event.clientY - press.y) >=
  DRAG_START_DISTANCE;

/**
 * 레이어 행 끌기(CV-34): 행을 누른 채 움직이면 끌고, 포인터 아래 행 사이(표시선) · 안(자식)을 놓을 자리로 본다.
 * 떼면 onMove로 한 번에 옮긴다. 자기 자신 · 하위 안처럼 못 놓는 자리는 표시하지 않는다
 */
export function useLayerDrag(
  nodes: readonly ScreenNodeView[],
  rows: readonly LayerRow[],
  onMove: (id: string, place: ScreenNodePlace) => void,
) {
  const press = useRef<Press | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<LayerDrop | null>(null);
  const end = useCallback(() => {
    press.current = null;
    setDragging(null);
    setDrop(null);
  }, []);
  const onRowPointerDown = useCallback(
    (id: string, event: ReactPointerEvent) => {
      if (event.button === MAIN_BUTTON) {
        press.current = { id, x: event.clientX, y: event.clientY };
      }
    },
    [],
  );
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const pressed = press.current;
    if (!pressed || (dragging === null && !moved(pressed, event))) {
      return;
    }
    if (dragging === null) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(pressed.id);
    }
    setDrop(dropAt(event, pressed.id, nodes, rows));
  };
  const onPointerUp = () => {
    if (dragging !== null && drop) {
      onMove(dragging, drop.place);
    }
    end();
  };
  return {
    dragging,
    drop,
    onRowPointerDown,
    listProps: { onPointerMove, onPointerUp, onPointerCancel: end },
  };
}

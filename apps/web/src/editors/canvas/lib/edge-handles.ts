import { CanvasHandleSide } from '@/editors/canvas/components/CanvasHandle';
import type { CanvasBox } from '@/editors/canvas/hooks/use-canvas-view';
import { boxCenter } from '@/editors/canvas/lib/box-center';

export interface EdgeHandles {
  readonly source: CanvasHandleSide;
  readonly target: CanvasHandleSide;
}

const DOWN: EdgeHandles = {
  source: CanvasHandleSide.Bottom,
  target: CanvasHandleSide.Top,
};
const UP: EdgeHandles = {
  source: CanvasHandleSide.Top,
  target: CanvasHandleSide.Bottom,
};
const RIGHT: EdgeHandles = {
  source: CanvasHandleSide.Right,
  target: CanvasHandleSide.Left,
};
const LEFT: EdgeHandles = {
  source: CanvasHandleSide.Left,
  target: CanvasHandleSide.Right,
};

/**
 * 직각 선의 두 끝 연결점(FL-7): 두 노드 가운데를 잇는 방향 중 더 먼 축으로 나가고 들어간다.
 * 아래에 있으면 아래 → 위, 오른쪽에 있으면 오른쪽 → 왼쪽
 */
export function edgeHandles(source: CanvasBox, target: CanvasBox): EdgeHandles {
  const from = boxCenter(source);
  const to = boxCenter(target);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy >= 0 ? DOWN : UP;
  }
  return dx >= 0 ? RIGHT : LEFT;
}

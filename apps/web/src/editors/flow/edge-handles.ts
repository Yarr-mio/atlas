import { FlowEdgeRoute } from '@polaris/schema';
import { CanvasHandleSide } from '@/editors/canvas';

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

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

const HALF = 2;

const centerOf = (rect: Rect) => ({
  x: rect.x + rect.width / HALF,
  y: rect.y + rect.height / HALF,
});

/**
 * 자동 직각 연결선의 두 끝 연결점(FL-7): 두 단계 가운데를 잇는 방향 중 더 먼 축으로 나가고 들어간다.
 * 아래에 있으면 아래 → 위, 오른쪽에 있으면 오른쪽 → 왼쪽
 */
export function edgeHandles(source: Rect, target: Rect): EdgeHandles {
  const from = centerOf(source);
  const to = centerOf(target);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy >= 0 ? DOWN : UP;
  }
  return dx >= 0 ? RIGHT : LEFT;
}

const horizontal = (dx: number) =>
  dx >= 0 ? CanvasHandleSide.Right : CanvasHandleSide.Left;
const vertical = (dy: number) =>
  dy >= 0 ? CanvasHandleSide.Bottom : CanvasHandleSide.Top;
const opposite: Readonly<Record<CanvasHandleSide, CanvasHandleSide>> = {
  [CanvasHandleSide.Top]: CanvasHandleSide.Bottom,
  [CanvasHandleSide.Bottom]: CanvasHandleSide.Top,
  [CanvasHandleSide.Left]: CanvasHandleSide.Right,
  [CanvasHandleSide.Right]: CanvasHandleSide.Left,
};

/**
 * 경로 종류별 연결점(FL-9). 가로 우선 = 옆으로 나가 위 · 아래로 들어간다, 세로 우선 = 위 · 아래로 나가 옆으로 들어간다.
 * 자동 직각 · 부드러운 선은 edgeHandles
 */
export function routeHandles(
  route: FlowEdgeRoute,
  source: Rect,
  target: Rect,
): EdgeHandles {
  const from = centerOf(source);
  const to = centerOf(target);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (route === FlowEdgeRoute.enum.horizontal) {
    return { source: horizontal(dx), target: opposite[vertical(dy)] };
  }
  if (route === FlowEdgeRoute.enum.vertical) {
    return { source: vertical(dy), target: opposite[horizontal(dx)] };
  }
  return edgeHandles(source, target);
}

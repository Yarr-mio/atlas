import { FlowEdgeRoute } from '@polaris/schema';
import {
  boxCenter,
  type CanvasBox,
  CanvasHandleSide,
  type EdgeHandles,
  edgeHandles,
} from '@/editors/canvas';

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
  source: CanvasBox,
  target: CanvasBox,
): EdgeHandles {
  const from = boxCenter(source);
  const to = boxCenter(target);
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

import { Position } from '@xyflow/react';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';

/** 연결점에서 곡선이 뻗어 나가는 최소 거리 · 두 끝 거리 대비 비율 */
const MIN_REACH = 40;
const REACH_RATIO = 0.25;
/** 3차 곡선 가운데(t=0.5)는 두 제어점을 옮긴 거리의 3/4만큼 움직인다 */
const BEND_TO_CONTROL = 1.3333333333333333;
/** 이름을 끌 때 선 위 가장 가까운 점을 찾는 표본 수 */
const SAMPLES = 64;
const CUBIC = 3;

export const EDGE_MIDDLE = 0.5;
export const NO_BEND: CanvasPoint = { x: 0, y: 0 };

const DIRECTION: Readonly<Record<Position, CanvasPoint>> = {
  [Position.Left]: { x: -1, y: 0 },
  [Position.Right]: { x: 1, y: 0 },
  [Position.Top]: { x: 0, y: -1 },
  [Position.Bottom]: { x: 0, y: 1 },
};

export interface EdgeEnd {
  readonly point: CanvasPoint;
  readonly side: Position;
}

/** 3차 베지어: 시작 · 제어점 둘 · 끝 */
export interface EdgeCurve {
  readonly start: CanvasPoint;
  readonly first: CanvasPoint;
  readonly second: CanvasPoint;
  readonly end: CanvasPoint;
}

function control(end: EdgeEnd, reach: number, bend: CanvasPoint): CanvasPoint {
  const direction = DIRECTION[end.side];
  return {
    x: end.point.x + direction.x * reach + bend.x * BEND_TO_CONTROL,
    y: end.point.y + direction.y * reach + bend.y * BEND_TO_CONTROL,
  };
}

/**
 * 두 연결점을 잇는 곡선. 연결점 방향으로 뻗어 나가서 같은 쪽 연결점끼리(같은 표 두 행)도 고리로 보인다.
 * bend는 곡선 가운데가 옮겨 간 거리다(◆를 끈 만큼 가운데가 따라온다)
 */
export function edgeCurve(
  source: EdgeEnd,
  target: EdgeEnd,
  bend: CanvasPoint = NO_BEND,
): EdgeCurve {
  const reach = Math.max(
    MIN_REACH,
    Math.hypot(
      target.point.x - source.point.x,
      target.point.y - source.point.y,
    ) * REACH_RATIO,
  );
  return {
    start: source.point,
    first: control(source, reach, bend),
    second: control(target, reach, bend),
    end: target.point,
  };
}

export function curvePath({ start, first, second, end }: EdgeCurve): string {
  return `M ${start.x} ${start.y} C ${first.x} ${first.y} ${second.x} ${second.y} ${end.x} ${end.y}`;
}

/** 곡선 위 t(0~1) 지점 */
export function pointAt(curve: EdgeCurve, t: number): CanvasPoint {
  const u = 1 - t;
  const a = u * u * u;
  const b = CUBIC * u * u * t;
  const c = CUBIC * u * t * t;
  const d = t * t * t;
  return {
    x:
      a * curve.start.x +
      b * curve.first.x +
      c * curve.second.x +
      d * curve.end.x,
    y:
      a * curve.start.y +
      b * curve.first.y +
      c * curve.second.y +
      d * curve.end.y,
  };
}

/** 한 점에서 가장 가까운 곡선 위 t(이름 끌기) */
export function nearestAt(curve: EdgeCurve, point: CanvasPoint): number {
  let best = { t: EDGE_MIDDLE, distance: Number.POSITIVE_INFINITY };
  for (let step = 0; step <= SAMPLES; step += 1) {
    const t = step / SAMPLES;
    const at = pointAt(curve, t);
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    if (distance < best.distance) {
      best = { t, distance };
    }
  }
  return best.t;
}

/** ◆를 from에서 to로 끌었을 때 새 bend */
export function dragBend(
  start: CanvasPoint,
  from: CanvasPoint,
  to: CanvasPoint,
): CanvasPoint {
  return { x: start.x + to.x - from.x, y: start.y + to.y - from.y };
}

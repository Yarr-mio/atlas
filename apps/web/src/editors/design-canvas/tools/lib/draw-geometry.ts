import type { ScreenPoint, ScreenRect } from '@polaris/doc-model';

/** 누른 채 이만큼(화면 px) 움직이지 않으면 끌기가 아니라 누르기다 */
export const CLICK_DISTANCE = 4;
/** 누르기로 만든 도형 크기 · 직선 길이(캔버스 px) */
export const CLICK_SHAPE_SIZE = 100;
export const CLICK_LINE_LENGTH = 100;
/** 자유선 점 사이 최소 거리(캔버스 px). 더 가까운 점은 버려 문서를 가볍게 한다 */
const FREEHAND_MIN_STEP = 2;
/** 선이 되는 최소 점 수 */
export const MIN_STROKE_POINTS = 2;

/** 그린 선: 캔버스 기준 상자와 상자 왼쪽 위 기준 점 */
export interface DrawnStroke {
  readonly rect: ScreenRect;
  readonly points: readonly ScreenPoint[];
}

export const distance = (a: ScreenPoint, b: ScreenPoint) =>
  Math.hypot(b.x - a.x, b.y - a.y);

/** 두 점을 꼭짓점으로 하는 상자(어느 쪽으로 끌어도) */
export function rectBetween(a: ScreenPoint, b: ScreenPoint): ScreenRect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

/** 누르기로 만든 도형: 누른 자리가 왼쪽 위인 기본 크기 */
export function clickShape(at: ScreenPoint): ScreenRect {
  return { ...at, width: CLICK_SHAPE_SIZE, height: CLICK_SHAPE_SIZE };
}

/** 점들을 감싸는 상자와, 그 상자 왼쪽 위 기준으로 옮긴 점 */
export function strokeOf(points: readonly ScreenPoint[]): DrawnStroke {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return {
    rect: {
      x: left,
      y: top,
      width: Math.max(...xs) - left,
      height: Math.max(...ys) - top,
    },
    points: points.map((p) => ({ x: p.x - left, y: p.y - top })),
  };
}

/** 직선 · 화살표: 두 점. 누르기면 오른쪽으로 기본 길이 */
export function lineStroke(start: ScreenPoint, end: ScreenPoint | null) {
  return strokeOf([
    start,
    end ?? { x: start.x + CLICK_LINE_LENGTH, y: start.y },
  ]);
}

/** 자유선: 따라 그린 경로. 너무 가까운 점은 버리고, 점이 둘보다 적으면 그리지 않는다 */
export function freehandStroke(
  path: readonly ScreenPoint[],
): DrawnStroke | null {
  const kept: ScreenPoint[] = [];
  for (const point of path) {
    const last = kept.at(-1);
    if (!last || distance(last, point) >= FREEHAND_MIN_STEP) {
      kept.push(point);
    }
  }
  return kept.length >= MIN_STROKE_POINTS ? strokeOf(kept) : null;
}

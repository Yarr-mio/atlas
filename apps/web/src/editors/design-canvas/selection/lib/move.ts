import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import type { Preview } from '@/editors/design-canvas/selection/lib/preview';

/** Shift 축 고정(CV-12): 더 많이 움직인 축만 남긴다 */
export function lockAxis(delta: ScreenPoint, locked: boolean): ScreenPoint {
  if (!locked) {
    return delta;
  }
  return Math.abs(delta.x) >= Math.abs(delta.y)
    ? { x: delta.x, y: 0 }
    : { x: 0, y: delta.y };
}

/** 고른 노드들을 같은 거리만큼 옮긴 칸(부모 기준이라 부모가 달라도 같은 거리) */
export function movePreview(
  nodes: readonly ScreenNodeView[],
  delta: ScreenPoint,
): Preview {
  return new Map(
    nodes.map((node) => [
      node.id,
      { x: node.x + delta.x, y: node.y + delta.y },
    ]),
  );
}

/** 방향키 한 번 거리(CV-12): 1px, Shift면 10px */
export const NUDGE_STEP = 1;
export const NUDGE_BIG_STEP = 10;

const ARROW: Readonly<Record<string, ScreenPoint>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** 방향키 → 옮길 거리. 방향키가 아니면 undefined */
export function nudgeOf(key: string, big: boolean): ScreenPoint | undefined {
  const direction = ARROW[key];
  if (!direction) {
    return undefined;
  }
  const step = big ? NUDGE_BIG_STEP : NUDGE_STEP;
  return { x: direction.x * step, y: direction.y * step };
}

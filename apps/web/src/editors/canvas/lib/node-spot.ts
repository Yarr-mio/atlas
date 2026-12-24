import type { CanvasBox } from '@/editors/canvas/hooks/use-canvas-view';
import type {
  CanvasPoint,
  CanvasSize,
} from '@/editors/canvas/lib/canvas-types';

/** 새 노드와 다른 노드 사이 빈 간격(캔버스 px). 선과 이름표가 지나갈 자리 */
export const NODE_GAP = 120;

export interface NodeSpotInput {
  /** 이미 있는 노드 자리 */
  readonly occupied: readonly CanvasBox[];
  /** 지금 보이는 영역 */
  readonly visible: CanvasBox;
  readonly size: CanvasSize;
}

interface Candidate {
  readonly at: CanvasPoint;
  /** 다른 노드 바로 옆 자리인지(새 노드를 기존 노드 가까이 두려고 먼저 고른다) */
  readonly adjacent: boolean;
}

const HALVES = 2;

const boxAt = (at: CanvasPoint, size: CanvasSize): CanvasBox => ({
  ...at,
  ...size,
});

/** 간격(NODE_GAP)을 두고도 겹치는지 */
const crowds = (a: CanvasBox, b: CanvasBox): boolean =>
  a.x < b.x + b.width + NODE_GAP &&
  b.x < a.x + a.width + NODE_GAP &&
  a.y < b.y + b.height + NODE_GAP &&
  b.y < a.y + a.height + NODE_GAP;

const inside = (outer: CanvasBox, inner: CanvasBox): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

const centerOf = (box: CanvasBox): CanvasPoint => ({
  x: box.x + box.width / HALVES,
  y: box.y + box.height / HALVES,
});

const distance = (a: CanvasPoint, b: CanvasPoint): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** 각 노드의 오른쪽 · 아래 · 왼쪽 · 위 자리와 보이는 영역 가운데 */
function candidates(
  occupied: readonly CanvasBox[],
  visible: CanvasBox,
  size: CanvasSize,
): Candidate[] {
  const around = occupied.flatMap((box) =>
    [
      { x: box.x + box.width + NODE_GAP, y: box.y },
      { x: box.x, y: box.y + box.height + NODE_GAP },
      { x: box.x - NODE_GAP - size.width, y: box.y },
      { x: box.x, y: box.y - NODE_GAP - size.height },
    ].map((at) => ({ at, adjacent: true })),
  );
  const middle = centerOf(visible);
  const centered = {
    x: middle.x - size.width / HALVES,
    y: middle.y - size.height / HALVES,
  };
  return [...around, { at: centered, adjacent: false }];
}

/**
 * 새 노드 자리: 다른 노드와 겹치지 않는 자리 중 ① 보이는 영역 안 ② 다른 노드 바로 옆 ③ 화면 가운데에 가까운 곳.
 * 보이는 영역 안에 자리가 없으면 화면 가운데에서 가장 가까운 빈 자리(가장 오른쪽 노드의 오른쪽은 늘 비어 있다)
 */
export function findNodeSpot({
  occupied,
  visible,
  size,
}: NodeSpotInput): CanvasPoint {
  const middle = centerOf(visible);
  const free = candidates(occupied, visible, size)
    .map(({ at, adjacent }) => {
      const box = boxAt(at, size);
      return {
        at,
        box,
        shown: inside(visible, box),
        near: adjacent,
        away: distance(centerOf(box), middle),
      };
    })
    .filter(({ box }) => !occupied.some((other) => crowds(box, other)));
  free.sort(
    (a, b) =>
      Number(b.shown) - Number(a.shown) ||
      (a.shown ? Number(b.near) - Number(a.near) : 0) ||
      a.away - b.away,
  );
  return free[0]?.at ?? middle;
}

import type { CanvasBox, CanvasPoint, CanvasSize } from '@/editors/canvas';
import {
  DEFAULT_COLUMN_WIDTH,
  DEFAULT_ROW_HEIGHT,
  EDGE_COLUMN_WIDTH,
  NUMBER_COLUMN_WIDTH,
  TABLE_CHROME_HEIGHT,
  TABLE_GAP,
} from '@/editors/policy/lib/policy-config';

/** 기본 너비 열 · 기본 높이 행으로 만든 새 표의 카드 크기 어림값 */
export function estimateTableSize(
  columnCount: number,
  rowCount: number,
): CanvasSize {
  return {
    width:
      NUMBER_COLUMN_WIDTH +
      columnCount * DEFAULT_COLUMN_WIDTH +
      EDGE_COLUMN_WIDTH,
    height: TABLE_CHROME_HEIGHT + rowCount * DEFAULT_ROW_HEIGHT,
  };
}

export interface TableSpotInput {
  /** 이미 있는 표 자리 */
  readonly occupied: readonly CanvasBox[];
  /** 지금 보이는 영역 */
  readonly visible: CanvasBox;
  readonly size: CanvasSize;
}

interface Candidate {
  readonly at: CanvasPoint;
  /** 다른 표 바로 옆 자리인지(새 표를 기존 표 가까이 두려고 먼저 고른다) */
  readonly adjacent: boolean;
}

const HALVES = 2;

const boxAt = (at: CanvasPoint, size: CanvasSize): CanvasBox => ({
  ...at,
  ...size,
});

/** 간격(TABLE_GAP)을 두고도 겹치는지 */
const crowds = (a: CanvasBox, b: CanvasBox): boolean =>
  a.x < b.x + b.width + TABLE_GAP &&
  b.x < a.x + a.width + TABLE_GAP &&
  a.y < b.y + b.height + TABLE_GAP &&
  b.y < a.y + a.height + TABLE_GAP;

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

/** 각 표의 오른쪽 · 아래 · 왼쪽 · 위 자리와 보이는 영역 가운데 */
function candidates(
  occupied: readonly CanvasBox[],
  visible: CanvasBox,
  size: CanvasSize,
): Candidate[] {
  const around = occupied.flatMap((box) =>
    [
      { x: box.x + box.width + TABLE_GAP, y: box.y },
      { x: box.x, y: box.y + box.height + TABLE_GAP },
      { x: box.x - TABLE_GAP - size.width, y: box.y },
      { x: box.x, y: box.y - TABLE_GAP - size.height },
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
 * 새 표 자리: 다른 표와 겹치지 않는 자리 중 ① 보이는 영역 안 ② 다른 표 바로 옆 ③ 화면 가운데에 가까운 곳.
 * 보이는 영역 안에 자리가 없으면 화면 가운데에서 가장 가까운 빈 자리(가장 오른쪽 표의 오른쪽은 늘 비어 있다)
 */
export function findTableSpot({
  occupied,
  visible,
  size,
}: TableSpotInput): CanvasPoint {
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

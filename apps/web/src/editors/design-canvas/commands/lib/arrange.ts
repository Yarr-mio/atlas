import type { ScreenNodeView } from '@polaris/doc-model';
import {
  absoluteBoxes,
  type Box,
  type NodePatch,
  type Preview,
  topSelected,
  unionBox,
} from '@/editors/design-canvas/selection';
import { HALF } from '@/shared/geometry';

/** 정렬(CV-24): 고른 것을 감싸는 상자의 변 · 가운데에 맞춘다 */
export const AlignEdge = {
  Left: 'left',
  Right: 'right',
  Top: 'top',
  Bottom: 'bottom',
  CenterX: 'center-x',
  CenterY: 'center-y',
} as const;
export type AlignEdge = (typeof AlignEdge)[keyof typeof AlignEdge];

export const Axis = { X: 'x', Y: 'y' } as const;
export type Axis = (typeof Axis)[keyof typeof Axis];

/** 정렬 · 가로 자동 배치는 2개부터, 간격 균등은 3개부터 */
export const MIN_ALIGN = 2;
export const MIN_DISTRIBUTE = 3;
/** 가로 자동 배치(Shift+A) 사이 간격(캔버스 px) */
export const ROW_GAP = 16;

interface Placed {
  readonly node: ScreenNodeView;
  readonly box: Box;
}

function placedOf(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
): Placed[] {
  const boxes = absoluteBoxes(nodes);
  return topSelected(nodes, selected).flatMap((node) => {
    const box = boxes.get(node.id);
    return box ? [{ node, box }] : [];
  });
}

/** 캔버스 위로 옮길 거리 → 부모 기준 자리 칸. 움직이지 않으면 뺀다 */
function shifted(entries: readonly [Placed, number, number][]): Preview {
  const preview = new Map<string, NodePatch>();
  for (const [{ node }, dx, dy] of entries) {
    if (dx !== 0 || dy !== 0) {
      preview.set(node.id, { x: node.x + dx, y: node.y + dy });
    }
  }
  return preview;
}

function alignShift(edge: AlignEdge, box: Box, all: Box): [number, number] {
  switch (edge) {
    case AlignEdge.Left:
      return [all.x - box.x, 0];
    case AlignEdge.Right:
      return [all.x + all.width - (box.x + box.width), 0];
    case AlignEdge.CenterX:
      return [all.x + all.width / HALF - (box.x + box.width / HALF), 0];
    case AlignEdge.Top:
      return [0, all.y - box.y];
    case AlignEdge.Bottom:
      return [0, all.y + all.height - (box.y + box.height)];
    case AlignEdge.CenterY:
      return [0, all.y + all.height / HALF - (box.y + box.height / HALF)];
  }
}

/** 정렬 미리보기(쓸 칸). 2개 미만이면 빈 것 */
export function alignPreview(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
  edge: AlignEdge,
): Preview {
  const placed = placedOf(nodes, selected);
  const all = unionBox(placed.map((each) => each.box));
  if (placed.length < MIN_ALIGN || !all) {
    return new Map();
  }
  return shifted(
    placed.map((each) => [each, ...alignShift(edge, each.box, all)]),
  );
}

const startOf = (box: Box, axis: Axis) => (axis === Axis.X ? box.x : box.y);
const sizeOf = (box: Box, axis: Axis) =>
  axis === Axis.X ? box.width : box.height;

/** 축을 따라 앞에서부터 차례로 놓는다: 첫 자리 start, 사이 gap */
function laidOut(
  placed: readonly Placed[],
  axis: Axis,
  start: number,
  gap: number,
): [Placed, number][] {
  let cursor = start;
  return [...placed]
    .sort((a, b) => startOf(a.box, axis) - startOf(b.box, axis))
    .map((each) => {
      const move = cursor - startOf(each.box, axis);
      cursor += sizeOf(each.box, axis) + gap;
      return [each, move];
    });
}

/** 간격 균등(Alt+Shift+H · V): 양끝은 그대로, 사이 간격을 같게. 3개 미만이면 빈 것 */
export function distributePreview(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
  axis: Axis,
): Preview {
  const placed = placedOf(nodes, selected);
  const all = unionBox(placed.map((each) => each.box));
  if (placed.length < MIN_DISTRIBUTE || !all) {
    return new Map();
  }
  const used = placed.reduce((sum, each) => sum + sizeOf(each.box, axis), 0);
  const gap = (sizeOf(all, axis) - used) / (placed.length - 1);
  return shifted(
    laidOut(placed, axis, startOf(all, axis), gap).map(([each, move]) =>
      axis === Axis.X ? [each, move, 0] : [each, 0, move],
    ),
  );
}

/** 가로 자동 배치(Shift+A): 왼쪽부터 차례로 ROW_GAP 간격, 위쪽 맞춤. 2개 미만이면 빈 것 */
export function rowPreview(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
): Preview {
  const placed = placedOf(nodes, selected);
  const all = unionBox(placed.map((each) => each.box));
  if (placed.length < MIN_ALIGN || !all) {
    return new Map();
  }
  return shifted(
    laidOut(placed, Axis.X, all.x, ROW_GAP).map(([each, move]) => [
      each,
      move,
      all.y - each.box.y,
    ]),
  );
}

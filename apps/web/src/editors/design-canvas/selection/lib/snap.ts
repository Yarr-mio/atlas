import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import type { Box } from '@/editors/design-canvas/selection/lib/geometry';
import type { ResizeHandle } from '@/editors/design-canvas/selection/lib/resize';
import { HALF } from '@/shared/geometry';

/** 이 거리(화면 px) 안이면 가이드에 붙는다(CV-12). 캔버스 거리는 배율로 나눈다 */
export const SNAP_DISTANCE = 6;

/** 가이드 선 방향: X는 세로선(x가 같음), Y는 가로선(y가 같음) */
export const GuideAxis = { X: 'x', Y: 'y' } as const;
export type GuideAxis = (typeof GuideAxis)[keyof typeof GuideAxis];

/** 붙은 자리에 그리는 가이드 선(캔버스 좌표): at 위치에서 from부터 to까지 */
export interface Guide {
  readonly axis: GuideAxis;
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

/** 상자의 세 줄(시작 · 가운데 · 끝) */
function lines(box: Box, axis: GuideAxis): readonly number[] {
  const start = axis === GuideAxis.X ? box.x : box.y;
  const size = axis === GuideAxis.X ? box.width : box.height;
  return [start, start + size / HALF, start + size];
}

/** 가이드가 덮을 다른 축 범위(두 상자를 함께) */
function span(a: Box, b: Box, axis: GuideAxis) {
  const cross = axis === GuideAxis.X ? GuideAxis.Y : GuideAxis.X;
  const [aStart, , aEnd] = lines(a, cross);
  const [bStart, , bEnd] = lines(b, cross);
  return {
    from: Math.min(aStart!, bStart!),
    to: Math.max(aEnd!, bEnd!),
  };
}

interface Match {
  readonly offset: number;
  readonly target: Box;
  readonly at: number;
}

/** 한 축에서 values 중 하나를 targets 줄에 붙일 가장 가까운 짝(threshold 안). 없으면 undefined */
function nearest(
  values: readonly number[],
  targets: readonly Box[],
  axis: GuideAxis,
  threshold: number,
): Match | undefined {
  const pairs = targets.flatMap((target) =>
    lines(target, axis).flatMap((at) =>
      values.map((value) => ({ offset: at - value, target, at })),
    ),
  );
  return pairs
    .filter((pair) => Math.abs(pair.offset) <= threshold)
    .reduce<Match | undefined>(
      (best, pair) =>
        !best || Math.abs(pair.offset) < Math.abs(best.offset) ? pair : best,
      undefined,
    );
}

const shifted = (box: Box, by: ScreenPoint): Box => ({
  ...box,
  x: box.x + by.x,
  y: box.y + by.y,
});

export interface SnapResult {
  /** 붙이려고 더 옮길 거리(캔버스 px) */
  readonly offset: ScreenPoint;
  readonly guides: readonly Guide[];
}

/**
 * 옮기는 상자를 대상 상자들의 가장자리 · 가운데에 붙인다(CV-12). 축마다 가장 가까운 줄 하나, threshold(캔버스 px) 안일 때만.
 * free가 false인 축(Shift 축 고정으로 묶인 축)은 붙이지 않는다
 */
export function snapMove(
  box: Box,
  targets: readonly Box[],
  threshold: number,
  free: { readonly x: boolean; readonly y: boolean } = { x: true, y: true },
): SnapResult {
  const x = free.x
    ? nearest(lines(box, GuideAxis.X), targets, GuideAxis.X, threshold)
    : undefined;
  const y = free.y
    ? nearest(lines(box, GuideAxis.Y), targets, GuideAxis.Y, threshold)
    : undefined;
  const offset = { x: x?.offset ?? 0, y: y?.offset ?? 0 };
  const snapped = shifted(box, offset);
  const guides: Guide[] = [];
  if (x) {
    guides.push({
      axis: GuideAxis.X,
      at: x.at,
      ...span(snapped, x.target, GuideAxis.X),
    });
  }
  if (y) {
    guides.push({
      axis: GuideAxis.Y,
      at: y.at,
      ...span(snapped, y.target, GuideAxis.Y),
    });
  }
  return { offset, guides };
}

/** 손잡이가 움직이는 변: 시작(왼쪽 · 위) · 끝(오른쪽 · 아래) */
const Edge = { Start: 'start', End: 'end' } as const;
type Edge = (typeof Edge)[keyof typeof Edge];

function movingEdges(handle: ResizeHandle): Record<GuideAxis, Edge | null> {
  return {
    x: handle.includes('e')
      ? Edge.End
      : handle.includes('w')
        ? Edge.Start
        : null,
    y: handle.includes('s')
      ? Edge.End
      : handle.includes('n')
        ? Edge.Start
        : null,
  };
}

interface EdgeSnap {
  readonly edge: Edge;
  readonly axis: GuideAxis;
  readonly targets: readonly Box[];
  readonly threshold: number;
}

/** 상자의 한 변만 가장 가까운 줄로 옮긴다(반대쪽 변은 그대로) */
function snapEdge(
  box: Box,
  { edge, axis, targets, threshold }: EdgeSnap,
): { box: Box; match: Match } | undefined {
  const [start, , end] = lines(box, axis);
  const match = nearest(
    [edge === Edge.Start ? start! : end!],
    targets,
    axis,
    threshold,
  );
  if (!match) {
    return undefined;
  }
  const position = axis === GuideAxis.X ? 'x' : 'y';
  const size = axis === GuideAxis.X ? 'width' : 'height';
  const next =
    edge === Edge.Start
      ? {
          ...box,
          [position]: box[position] + match.offset,
          [size]: box[size] - match.offset,
        }
      : { ...box, [size]: box[size] + match.offset };
  return { box: next, match };
}

/**
 * 크기 바꾸기도 같은 가이드에 붙인다(CV-12): 손잡이가 움직이는 변만 가장 가까운 줄에 맞춘다. 비율 유지 · 가운데 고정
 * 중에는 붙이지 않는다(R-6)
 */
export function snapResize(
  box: Box,
  handle: ResizeHandle,
  targets: readonly Box[],
  threshold: number,
): { box: Box; guides: readonly Guide[] } {
  const edges = movingEdges(handle);
  let next = box;
  const guides: Guide[] = [];
  for (const axis of [GuideAxis.X, GuideAxis.Y]) {
    const edge = edges[axis];
    const snapped = edge
      ? snapEdge(next, { edge, axis, targets, threshold })
      : undefined;
    if (snapped) {
      next = snapped.box;
      guides.push({
        axis,
        at: snapped.match.at,
        ...span(next, snapped.match.target, axis),
      });
    }
  }
  return { box: next, guides };
}

/**
 * 붙을 대상(CV-12): 옮기는 노드와 같은 부모의 다른 노드들과 그 부모 프레임. 옮기는 노드 · 그 하위는 뺀다
 */
export function snapTargets(
  nodes: readonly ScreenNodeView[],
  boxes: ReadonlyMap<string, Box>,
  moving: readonly ScreenNodeView[],
): Box[] {
  const [first] = moving;
  if (!first) {
    return [];
  }
  const movingIds = new Set(moving.map((node) => node.id));
  const siblings = nodes.filter(
    (node) => node.parent === first.parent && !movingIds.has(node.id),
  );
  const parent = first.parent === null ? undefined : boxes.get(first.parent);
  return [
    ...siblings.flatMap((node) => boxes.get(node.id) ?? []),
    ...(parent ? [parent] : []),
  ];
}

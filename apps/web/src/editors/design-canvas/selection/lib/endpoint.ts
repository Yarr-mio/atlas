import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import { strokeOf } from '@/editors/design-canvas/tools';
import {
  type Box,
  parentOrigin,
} from '@/editors/design-canvas/selection/lib/geometry';
import type { NodePatch } from '@/editors/design-canvas/selection/lib/preview';

/** 직선 · 화살표 끝점: 처음(0) · 끝(1) */
export const LineEnd = { Start: 0, End: 1 } as const;
export type LineEnd = (typeof LineEnd)[keyof typeof LineEnd];

/** 끝점의 캔버스 기준 자리 */
export function endpointAt(
  node: ScreenNodeView,
  box: Box,
  end: LineEnd,
): ScreenPoint | undefined {
  const points = node.points ?? [];
  const point = end === LineEnd.Start ? points[0] : points.at(-1);
  return point ? { x: box.x + point.x, y: box.y + point.y } : undefined;
}

/** 끝점 하나를 캔버스 점 at으로 옮긴 직선(상자는 두 점을 다시 감싼다, 부모 기준) */
export function moveEndpoint(
  node: ScreenNodeView,
  boxes: ReadonlyMap<string, Box>,
  end: LineEnd,
  at: ScreenPoint,
): NodePatch | undefined {
  const box = boxes.get(node.id);
  const start = box && endpointAt(node, box, LineEnd.Start);
  const finish = box && endpointAt(node, box, LineEnd.End);
  if (!start || !finish) {
    return undefined;
  }
  const stroke = strokeOf(end === LineEnd.Start ? [at, finish] : [start, at]);
  const origin = parentOrigin(node, boxes);
  return {
    x: stroke.rect.x - origin.x,
    y: stroke.rect.y - origin.y,
    width: stroke.rect.width,
    height: stroke.rect.height,
    points: stroke.points,
  };
}

import type {
  ArchitectureArrowView,
  ArchitectureView,
  CanvasNodeView,
} from '@polaris/doc-model';
import {
  type CanvasBox,
  CanvasEdgeRoute,
  type CanvasEdgeView,
  edgeHandles,
} from '@/editors/canvas';
import { NODE_SIZE } from '@/editors/architecture/lib/node-kinds';

/** 화살표 → 캔버스 직각 선. 두 노드가 마주 보는 쪽에서 나가고 들어간다 */
export function arrowEdges(
  arrows: readonly ArchitectureArrowView[],
  places: readonly CanvasNodeView[],
): CanvasEdgeView[] {
  const boxes = new Map<string, CanvasBox>(
    places.map((place) => [place.id, { ...NODE_SIZE, ...place }]),
  );
  return arrows.flatMap(({ id, from, to, label }) => {
    const source = boxes.get(from);
    const target = boxes.get(to);
    if (!source || !target) {
      return [];
    }
    const handles = edgeHandles(source, target);
    return [
      {
        id,
        source: from,
        sourceHandle: handles.source,
        target: to,
        targetHandle: handles.target,
        label,
        route: CanvasEdgeRoute.Step,
      },
    ];
  });
}

/** 새로 이을 수 있는 두 노드인지. 자신 · 이미 이은 쌍(반대 방향도: 선이 겹친다) · 없는 노드는 안 된다 */
export function canConnect(
  { nodes, arrows }: ArchitectureView,
  from: string,
  to: string,
): boolean {
  const exists = (id: string) => nodes.some((node) => node.id === id);
  const joined = arrows.some(
    (arrow) =>
      (arrow.from === from && arrow.to === to) ||
      (arrow.from === to && arrow.to === from),
  );
  return from !== to && exists(from) && exists(to) && !joined;
}

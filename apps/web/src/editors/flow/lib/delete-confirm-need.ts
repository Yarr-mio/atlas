import type { FlowEdgeView } from '@polaris/doc-model';

type EdgeEnds = Pick<FlowEdgeView, 'from' | 'to'>;

/** 선택 삭제 확인 창이 필요한지(FL-11): 고른 단계에 붙은 연결선이 하나라도 있을 때만 */
export function hasAttachedEdges(
  selectedIds: ReadonlySet<string>,
  edges: readonly EdgeEnds[],
): boolean {
  return edges.some(
    (edge) => selectedIds.has(edge.from) || selectedIds.has(edge.to),
  );
}

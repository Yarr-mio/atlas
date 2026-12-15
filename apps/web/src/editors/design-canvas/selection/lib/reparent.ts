import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { frameAt } from '@/editors/design-canvas/tools';

export interface Reparent {
  readonly id: string;
  readonly parent: string | null;
}

/** 옮긴 노드와 그 하위(nodes는 부모가 자식보다 앞) */
function subtreeOf(nodes: readonly ScreenNodeView[], ids: readonly string[]) {
  const inside = new Set(ids);
  for (const node of nodes) {
    if (node.parent !== null && inside.has(node.parent)) {
      inside.add(node.id);
    }
  }
  return inside;
}

/** 화면(최상위 프레임)은 다른 프레임 안으로 들어가지 않는다 */
const isScreen = (node: ScreenNodeView) =>
  node.type === ScreenNodeType.enum.frame && node.parent === null;

/**
 * 옮긴 뒤 부모가 바뀌는 노드(CV-12, R-6, 피그마와 같음): 포인터를 놓은 곳의 가장 안쪽 보이는 프레임의 자식이 되고,
 * 프레임 밖이면 최상위. nodes는 옮긴 뒤 자리
 */
export function reparentsAfterMove(
  nodes: readonly ScreenNodeView[],
  moved: readonly string[],
  droppedAt: ScreenPoint,
): Reparent[] {
  const carried = subtreeOf(nodes, moved);
  const { parent } = frameAt(
    nodes.filter((node) => !carried.has(node.id)),
    droppedAt,
  );
  return nodes.flatMap((node) =>
    moved.includes(node.id) && parent !== node.parent && !isScreen(node)
      ? [{ id: node.id, parent }]
      : [],
  );
}

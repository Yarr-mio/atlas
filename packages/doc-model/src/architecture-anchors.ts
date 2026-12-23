import {
  ArchitectureArrowCells,
  ArchitectureNodeCells,
  FixedDocItemKind,
} from '@polaris/schema';
import { architectureOf } from './architecture-view.ts';
import {
  byId,
  contractById,
  contractCells,
  type FixedAnchor,
} from './fixed-doc-anchor.ts';
import type { FixedDocItems } from './fixed-doc-items.ts';

/** 구성도 노드. 화살표는 출발 노드의 칸이다 */
export function architectureAnchors(items: FixedDocItems): FixedAnchor[] {
  const { nodes, arrows } = architectureOf(items);
  return nodes.map(({ id, deleted, ...node }) => {
    const outgoing = arrows
      .filter(({ from }) => from === id)
      .map(({ from: _from, ...arrow }) => arrow);
    return {
      itemKey: id,
      kind: FixedDocItemKind.enum.arch_node,
      name: node.name,
      deleted,
      cells: { ...node, arrows: byId(outgoing) },
      contract: () =>
        contractCells(ArchitectureNodeCells, {
          ...node,
          arrows: contractById(ArchitectureArrowCells, outgoing),
        }),
    };
  });
}

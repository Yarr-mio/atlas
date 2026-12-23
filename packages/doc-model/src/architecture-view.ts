import {
  ArchitectureArrowCells,
  ArchitectureItemType,
  ArchitectureNodeCells,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type FixedDocItems,
  fixedDocItems,
  itemsOfType,
  live,
} from './fixed-doc-items.ts';

/** 구성도 노드. 위치는 selectCanvasNodes로 읽는다 */
export interface ArchitectureNodeView extends ArchitectureNodeCells {
  readonly id: string;
  readonly deleted: boolean;
}

export interface ArchitectureArrowView extends ArchitectureArrowCells {
  readonly id: string;
}

export interface ArchitectureView {
  readonly nodes: readonly ArchitectureNodeView[];
  /** 두 끝 노드가 모두 살아 있는 화살표만 */
  readonly arrows: readonly ArchitectureArrowView[];
}

/** 지운 노드까지 담은 구성도(anchor 투영 · 이력 비교용) */
export function architectureOf(items: FixedDocItems): ArchitectureView {
  const { node, arrow } = ArchitectureItemType.enum;
  const nodes = itemsOfType(items, node, ArchitectureNodeCells).map(
    ({ id, deleted, cells }) => ({ id, deleted, ...cells }),
  );
  const alive = new Set(live(nodes).map(({ id }) => id));
  return {
    nodes,
    arrows: live(itemsOfType(items, arrow, ArchitectureArrowCells))
      .filter(({ cells }) => alive.has(cells.from) && alive.has(cells.to))
      .map(({ id, cells }) => ({ id, ...cells })),
  };
}

/** 편집 화면이 읽는 구성도(살아 있는 항목만). 설명 글은 markdownTextOf */
export function selectArchitecture(doc: Y.Doc): ArchitectureView {
  const { nodes, arrows } = architectureOf(fixedDocItems(doc));
  return { nodes: live(nodes), arrows };
}

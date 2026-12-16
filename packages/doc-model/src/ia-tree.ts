import type { IaNodeKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { iaNodeRecords, type IaNodeRecord } from './ia-structure.ts';
import { byPos } from './structure.ts';

/** 화면이 그리는 노드. parent는 살아 있는 상위(지운 상위는 건너뛴다), 없으면 최상위 */
export interface IaNodeView {
  readonly id: string;
  readonly title: string;
  readonly kind: IaNodeKind;
  readonly parent: string | null;
  readonly depth: number;
  /** 형제 사이 자리(0부터)와 형제 수 */
  readonly index: number;
  readonly siblingCount: number;
}

interface TreeNode {
  readonly record: IaNodeRecord;
  readonly parent: string | null;
}

/** 살아 있는 가장 가까운 상위. 고리(동시 편집)나 없는 상위면 null */
function liveParent(
  record: IaNodeRecord,
  records: ReadonlyMap<string, IaNodeRecord>,
): string | null {
  const seen = new Set([record.id]);
  let current = record.parent;
  while (current !== null && !seen.has(current)) {
    const parent = records.get(current);
    if (!parent) {
      return null;
    }
    if (parent.live) {
      return current;
    }
    seen.add(current);
    current = parent.parent;
  }
  return null;
}

function childrenMap(
  records: ReadonlyMap<string, IaNodeRecord>,
): Map<string | null, TreeNode[]> {
  const children = new Map<string | null, TreeNode[]>();
  const live = [...records.values()].filter((r) => r.live).sort(byPos);
  for (const record of live) {
    const parent = liveParent(record, records);
    const list = children.get(parent) ?? [];
    list.push({ record, parent });
    children.set(parent, list);
  }
  return children;
}

/**
 * 살아 있는 노드를 계층 순서(위에서 아래, 형제는 pos 순)로. 동시 편집으로 생긴 고리는
 * pos가 가장 앞인 노드를 최상위로 보고 끊는다
 */
export function selectIaNodes(doc: Y.Doc): IaNodeView[] {
  const records = iaNodeRecords(doc);
  const children = childrenMap(records);
  const views: IaNodeView[] = [];
  const visited = new Set<string>();
  type Place = Pick<IaNodeView, 'parent' | 'depth' | 'index' | 'siblingCount'>;
  const visit = (node: TreeNode, place: Place) => {
    const { id, title, kind } = node.record;
    visited.add(id);
    views.push({ id, title, kind, ...place });
    const kids = (children.get(id) ?? []).filter(
      (kid) => !visited.has(kid.record.id),
    );
    kids.forEach((kid, index) =>
      visit(kid, {
        parent: id,
        depth: place.depth + 1,
        index,
        siblingCount: kids.length,
      }),
    );
  };
  const roots = children.get(null) ?? [];
  roots.forEach((root, index) =>
    visit(root, { parent: null, depth: 0, index, siblingCount: roots.length }),
  );
  const cut = [...children.values()]
    .flat()
    .filter((node) => !visited.has(node.record.id))
    .sort((a, b) => byPos(a.record, b.record));
  for (const node of cut) {
    if (!visited.has(node.record.id)) {
      visit(node, { parent: null, depth: 0, index: 0, siblingCount: 1 });
    }
  }
  return views;
}

/** 그 노드의 모든 하위(자기 자신 제외). 상위 항목으로 고를 수 없는 것들이다(IA-6) */
export function iaDescendants(
  nodes: readonly IaNodeView[],
  id: string,
): Set<string> {
  const found = new Set<string>();
  const queue = [id];
  for (let current = queue.shift(); current; current = queue.shift()) {
    for (const node of nodes) {
      if (node.parent === current && !found.has(node.id)) {
        found.add(node.id);
        queue.push(node.id);
      }
    }
  }
  return found;
}

/** 같은 상위 아래 형제를 순서대로 */
export function iaSiblings(
  nodes: readonly IaNodeView[],
  parent: string | null,
): IaNodeView[] {
  return nodes.filter((node) => node.parent === parent);
}

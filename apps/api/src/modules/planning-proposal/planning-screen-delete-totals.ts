import {
  SCREEN_CONTAINER_TYPES,
  SCREEN_DESCRIPTION_TYPE,
  type ScreenEditOp,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  deleteClosureOf,
  isLiveScreenItem,
  readScreenTree,
  type ScreenTree,
  type ScreenTreeItem,
} from '@/modules/planning-proposal/planning-ops-screen-closure.ts';

const TreeOp = {
  AddNode: 'add_node',
  MoveNode: 'move_node',
  DeleteNodes: 'delete_nodes',
  AddDescription: 'add_description',
  DeleteDescription: 'delete_description',
} as const satisfies Record<string, ScreenEditOp['op']>;

type OpOf<K extends ScreenEditOp['op']> = Extract<ScreenEditOp, { op: K }>;
type DeleteNodesOp = OpOf<typeof TreeOp.DeleteNodes>;
type AddNodeOp = OpOf<typeof TreeOp.AddNode>;
type MoveNodeOp = OpOf<typeof TreeOp.MoveNode>;

/** delete_nodes마다 지워질 노드 수(하위 · 설명 포함) */
export type ScreenDeleteTotals = ReadonlyMap<ScreenEditOp, number>;

const isDeleteNodes = (op: ScreenEditOp): op is DeleteNodesOp =>
  op.op === TreeOp.DeleteNodes;

const isNode = (item: ScreenTreeItem | undefined): boolean =>
  ScreenNodeType.safeParse(item?.type).success;

function canContain(tree: ScreenTree, parent: string | null): boolean {
  if (parent === null) {
    return true;
  }
  const type = ScreenNodeType.safeParse(tree.get(parent)?.type);
  return type.success && SCREEN_CONTAINER_TYPES.has(type.data);
}

/** id가 ancestor 자신이거나 그 아래에 있는지 */
function isWithin(tree: ScreenTree, id: string, ancestor: string): boolean {
  const seen = new Set<string>();
  let current: unknown = id;
  while (typeof current === 'string' && !seen.has(current)) {
    if (current === ancestor) {
      return true;
    }
    seen.add(current);
    current = tree.get(current)?.parent;
  }
  return false;
}

/**
 * 삭제 건수에 영향을 주는 연산만 부모 · 대상 관계에 반영한다. 목록을 읽을 때마다 부르므로 문서를 복제하지 않는다.
 * 요약만 만들므로, 이미 처리됐거나 대상이 사라져 적용할 수 없는 연산은 건너뛴다
 */
class DeleteCounter {
  private readonly tree: Map<string, ScreenTreeItem>;
  private readonly refs = new Map<string, string>();
  private added = 0;

  constructor(tree: ScreenTree) {
    this.tree = new Map(tree);
  }

  apply(op: ScreenEditOp): void {
    switch (op.op) {
      case TreeOp.AddNode:
        this.addNode(op);
        return;
      case TreeOp.MoveNode:
        this.moveNode(op);
        return;
      case TreeOp.AddDescription:
        if (isNode(this.tree.get(op.targetNodeId))) {
          this.add({
            type: SCREEN_DESCRIPTION_TYPE,
            parent: undefined,
            target: op.targetNodeId,
          });
        }
        return;
      case TreeOp.DeleteDescription:
        if (this.tree.get(op.descriptionId)?.type === SCREEN_DESCRIPTION_TYPE) {
          this.tree.delete(op.descriptionId);
        }
        return;
    }
  }

  /** 지워질 수를 세고 지운다 */
  deleteNodes({ nodeIds }: DeleteNodesOp): number {
    const closure = deleteClosureOf(this.tree, nodeIds);
    if (nodeIds.every((id) => isNode(this.tree.get(id)))) {
      closure.forEach((id) => this.tree.delete(id));
    }
    return closure.size;
  }

  private add(item: ScreenTreeItem): string {
    this.added += 1;
    const id = `added:${this.added}`;
    this.tree.set(id, item);
    return id;
  }

  private addNode({ type, parent, parentRef, ref }: AddNodeOp): void {
    const place =
      parentRef === undefined ? (parent ?? null) : this.refs.get(parentRef);
    if (place === undefined || !canContain(this.tree, place)) {
      return;
    }
    const id = this.add({ type, parent: place, target: undefined });
    if (ref !== undefined) {
      this.refs.set(ref, id);
    }
  }

  private moveNode({ nodeId, parent }: MoveNodeOp): void {
    const node = this.tree.get(nodeId);
    if (
      node &&
      isNode(node) &&
      canContain(this.tree, parent) &&
      (parent === null || !isWithin(this.tree, parent, nodeId))
    ) {
      this.tree.set(nodeId, { ...node, parent });
    }
  }
}

/** 앞선 연산이 옮기거나 지우거나 더한 노드를 반영해 센다(#440) */
export function screenDeleteTotals(
  doc: Y.Doc,
  ops: readonly ScreenEditOp[],
): ScreenDeleteTotals {
  const deletes = ops.filter(isDeleteNodes);
  // 이미 반영된 제안은 지울 노드가 남아 있지 않아 여기서 끝난다
  if (
    !deletes.some(({ nodeIds }) =>
      nodeIds.some((id) => isLiveScreenItem(doc, id)),
    )
  ) {
    return new Map(deletes.map((op) => [op, 0]));
  }
  const counter = new DeleteCounter(readScreenTree(doc));
  const totals = new Map<ScreenEditOp, number>();
  for (const op of ops.slice(0, ops.indexOf(deletes.at(-1)!) + 1)) {
    if (isDeleteNodes(op)) {
      totals.set(op, counter.deleteNodes(op));
    } else {
      counter.apply(op);
    }
  }
  return totals;
}

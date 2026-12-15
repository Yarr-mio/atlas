import type { ScreenNodeView } from '@polaris/doc-model';
import { topSelected } from '@/editors/design-canvas/selection';

/** 겹침 순서 바꾸기(CV-23): ⌘] 앞으로 · ⌘[ 뒤로 · ] 맨 앞으로 · [ 맨 뒤로 */
export const StackMove = {
  Forward: 'forward',
  Backward: 'backward',
  Front: 'front',
  Back: 'back',
} as const;
export type StackMove = (typeof StackMove)[keyof typeof StackMove];

/** 한 부모 아래 새 형제 순서(0 = 맨 뒤) */
export interface SiblingOrder {
  readonly parent: string | null;
  readonly order: readonly string[];
}

function swapped(ids: string[], at: number): void {
  const next = ids[at + 1];
  const here = ids[at];
  if (next !== undefined && here !== undefined) {
    ids[at] = next;
    ids[at + 1] = here;
  }
}

function reordered(
  ids: readonly string[],
  picked: ReadonlySet<string>,
  move: StackMove,
): string[] {
  const others = ids.filter((id) => !picked.has(id));
  const mine = ids.filter((id) => picked.has(id));
  if (move === StackMove.Front) {
    return [...others, ...mine];
  }
  if (move === StackMove.Back) {
    return [...mine, ...others];
  }
  const next = [...ids];
  if (move === StackMove.Forward) {
    for (let at = next.length - 1; at > 0; at -= 1) {
      if (picked.has(next[at - 1]!) && !picked.has(next[at]!)) {
        swapped(next, at - 1);
      }
    }
    return next;
  }
  for (let at = 0; at < next.length - 1; at += 1) {
    if (picked.has(next[at + 1]!) && !picked.has(next[at]!)) {
      swapped(next, at);
    }
  }
  return next;
}

/** 고른 것(맨 위 노드)이 든 부모마다 바뀐 형제 순서. 형제 안에서만 움직이고 바뀌지 않은 부모는 뺀다 */
export function stackOrders(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
  move: StackMove,
): SiblingOrder[] {
  const picked = new Set(topSelected(nodes, selected).map((node) => node.id));
  const parents = new Set(
    nodes.filter((node) => picked.has(node.id)).map((node) => node.parent),
  );
  return [...parents].flatMap((parent) => {
    const ids = nodes
      .filter((node) => node.parent === parent)
      .map((node) => node.id);
    const order = reordered(ids, picked, move);
    return order.some((id, at) => id !== ids[at]) ? [{ parent, order }] : [];
  });
}

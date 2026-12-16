import type { ScreenNodeView } from '@polaris/doc-model';

/** 부모 id → 자식(레이어 순서 = 그리는 순서) */
export function childrenByParent(
  nodes: readonly ScreenNodeView[],
): ReadonlyMap<string, readonly ScreenNodeView[]> {
  const children = new Map<string, ScreenNodeView[]>();
  for (const node of nodes) {
    if (node.parent === null) {
      continue;
    }
    const siblings = children.get(node.parent);
    if (siblings) {
      siblings.push(node);
    } else {
      children.set(node.parent, [node]);
    }
  }
  return children;
}

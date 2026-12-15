import type { ScreenNodeView } from '@polaris/doc-model';

/**
 * ⌘/Ctrl+A(CV-11, R-6): 지금 고른 것과 같은 단계의 형제 모두. 아무것도 안 골랐으면 최상위 모두
 */
export function selectAllAtLevel(
  nodes: readonly ScreenNodeView[],
  selected: ReadonlySet<string>,
): Set<string> {
  const first = nodes.find((node) => selected.has(node.id));
  const parent = first ? first.parent : null;
  return new Set(
    nodes.filter((node) => node.parent === parent).map((node) => node.id),
  );
}

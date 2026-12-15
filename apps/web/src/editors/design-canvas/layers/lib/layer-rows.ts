import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';

export interface LayerRow {
  readonly node: ScreenNodeView;
  /** 자식이 있어 ▾/▸로 접을 수 있다 */
  readonly hasChildren: boolean;
  readonly collapsed: boolean;
}

/**
 * 레이어 열에 보이는 행(CV-34): 레이어 순서(부모 다음 자식, 형제는 뒤 → 앞) 그대로, 접은 부모의 하위는 뺀다.
 * nodes는 selectScreenNodes 순서(깊이 우선)다
 */
export function visibleLayerRows(
  nodes: readonly ScreenNodeView[],
  collapsed: ReadonlySet<string>,
): LayerRow[] {
  const parents = new Set(nodes.map((node) => node.parent));
  const rows: LayerRow[] = [];
  let hiddenBelow: number | null = null;
  for (const node of nodes) {
    if (hiddenBelow !== null && node.depth > hiddenBelow) {
      continue;
    }
    hiddenBelow = null;
    const hasChildren = parents.has(node.id);
    const isCollapsed = hasChildren && collapsed.has(node.id);
    rows.push({ node, hasChildren, collapsed: isCollapsed });
    if (isCollapsed) {
      hiddenBelow = node.depth;
    }
  }
  return rows;
}

/** 행 이름: 프레임은 화면 ID + 이름, 이름이 없으면 텍스트는 글, 나머지는 종류 이름 */
export function layerName(node: ScreenNodeView): string {
  if (node.type === ScreenNodeType.enum.frame) {
    return [node.screenId, node.name].filter(Boolean).join(' ');
  }
  if (node.name !== '') {
    return node.name;
  }
  return node.text || SCREEN_NODE_LABEL[node.type];
}

/** 그 노드의 모든 조상 id(가까운 부모부터) */
export function layerAncestors(
  nodes: readonly ScreenNodeView[],
  id: string,
): string[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const found: string[] = [];
  for (
    let parent = byId.get(id)?.parent ?? null;
    parent !== null && !found.includes(parent);
    parent = byId.get(parent)?.parent ?? null
  ) {
    found.push(parent);
  }
  return found;
}

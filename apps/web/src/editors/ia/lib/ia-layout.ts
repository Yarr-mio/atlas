import type { CanvasNodeView, IaNodeView } from '@polaris/doc-model';
import {
  IA_COLUMN_GAP,
  IA_INDENT,
  IA_LIST_GAP,
  IA_NODE_HEIGHT,
  IA_NODE_WIDTH,
  IA_ROW_GAP,
} from '@/editors/ia/lib/ia-config';
import { HALF } from '@/shared/geometry';

const COLUMN_Y = IA_NODE_HEIGHT + IA_ROW_GAP;
const LIST_STEP = IA_NODE_HEIGHT + IA_LIST_GAP;
/** 열 바로 아래 목록의 들여쓰기 단계. 그 아래 단계는 하나씩 더 들여 쓴다 */
const FIRST_LIST_LEVEL = 1;

function childrenOf(
  nodes: readonly IaNodeView[],
): Map<string | null, IaNodeView[]> {
  const children = new Map<string | null, IaNodeView[]>();
  for (const node of nodes) {
    const list = children.get(node.parent) ?? [];
    list.push(node);
    children.set(node.parent, list);
  }
  return children;
}

const box = (id: string, x: number, y: number): CanvasNodeView => ({
  id,
  x,
  y,
  width: IA_NODE_WIDTH,
  height: IA_NODE_HEIGHT,
});

/**
 * 위에서 아래로 펼쳐지는 계층도(IA-3 · C02): 최상위는 맨 위, 그 하위는 한 줄로 늘어선 열,
 * 그 아래 단계는 열 밑에 들여 쓴 목록으로 쌓는다. 최상위는 자기 열들의 가운데에 선다
 */
export function layoutIa(nodes: readonly IaNodeView[]): CanvasNodeView[] {
  const children = childrenOf(nodes);
  const placed = new Map<string, CanvasNodeView>();
  let cursor = 0;

  const placeColumn = (column: IaNodeView): number => {
    placed.set(column.id, box(column.id, cursor, COLUMN_Y));
    let right = cursor + IA_NODE_WIDTH;
    let y = COLUMN_Y + LIST_STEP;
    const walk = (parent: string, level: number) => {
      for (const kid of children.get(parent) ?? []) {
        const x = cursor + IA_INDENT * level;
        placed.set(kid.id, box(kid.id, x, y));
        right = Math.max(right, x + IA_NODE_WIDTH);
        y += LIST_STEP;
        walk(kid.id, level + 1);
      }
    };
    walk(column.id, FIRST_LIST_LEVEL);
    return right;
  };

  for (const root of children.get(null) ?? []) {
    const start = cursor;
    const columns = children.get(root.id) ?? [];
    for (const column of columns) {
      cursor = placeColumn(column) + IA_COLUMN_GAP;
    }
    const end =
      columns.length > 0 ? cursor - IA_COLUMN_GAP : start + IA_NODE_WIDTH;
    placed.set(root.id, box(root.id, (start + end - IA_NODE_WIDTH) / HALF, 0));
    cursor = Math.max(cursor, end + IA_COLUMN_GAP);
  }
  return nodes.flatMap((node) => {
    const view = placed.get(node.id);
    return view ? [view] : [];
  });
}

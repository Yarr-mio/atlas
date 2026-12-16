import { screenDescendants, type ScreenNodeView } from '@polaris/doc-model';
import { SCREEN_CONTAINER_TYPES, ScreenNodeType } from '@polaris/schema';

/** 내보낼 그림 기준 영역(px, 내보낼 노드 왼쪽 위 = 0,0) */
export interface SceneRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** 그릴 노드 하나: 그림 기준 왼쪽 위와, 자르는 조상 프레임이 겹친 영역(없으면 null) */
export interface SceneItem {
  readonly node: ScreenNodeView;
  readonly x: number;
  readonly y: number;
  readonly clip: SceneRect | null;
}

/** 내보낼 그림: 크기 = 내보낼 노드 크기, 그리는 순서(뒤 → 앞) 노드 목록 */
export interface ExportScene {
  readonly root: ScreenNodeView;
  readonly items: readonly SceneItem[];
}

/** PNG로 내보낼 수 있는 노드: 그룹 · 프레임(CV-33) */
export const isExportable = (node: ScreenNodeView | undefined): boolean =>
  node !== undefined && SCREEN_CONTAINER_TYPES.has(node.type);

function intersect(a: SceneRect | null, b: SceneRect): SceneRect {
  if (!a) {
    return b;
  }
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y),
  };
}

/** 자식이 받는 자르기 영역: 부모가 프레임이면 부모 영역과 겹친 곳, 아니면 부모가 받은 그대로 */
function childClip(
  parent: ScreenNodeView | undefined,
  origin: { x: number; y: number },
  inherited: SceneRect | null,
): SceneRect | null {
  return parent?.type === ScreenNodeType.enum.frame
    ? intersect(inherited, {
        ...origin,
        width: parent.width,
        height: parent.height,
      })
    : inherited;
}

/**
 * 노드와 모든 하위를 그릴 목록으로. 화면처럼 프레임은 자식을 자기 영역으로 자르고, 내보낼 노드 밖은 그림 크기가 자른다.
 * nodes는 selectScreenNodes 순서(부모가 자식보다 앞 = 그리는 순서). 그룹 · 프레임이 아니면 null
 */
export function exportScene(
  nodes: readonly ScreenNodeView[],
  rootId: string,
): ExportScene | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const root = byId.get(rootId);
  if (!root || !isExportable(root)) {
    return null;
  }
  const inside = screenDescendants(nodes, rootId);
  const placed = new Map<string, { x: number; y: number }>([
    [rootId, { x: 0, y: 0 }],
  ]);
  const clips = new Map<string, SceneRect | null>([[rootId, null]]);
  const items: SceneItem[] = [{ node: root, x: 0, y: 0, clip: null }];
  for (const node of nodes) {
    const parent = node.parent;
    const origin = parent === null ? undefined : placed.get(parent);
    if (!inside.has(node.id) || parent === null || !origin) {
      continue;
    }
    const at = { x: origin.x + node.x, y: origin.y + node.y };
    const clip = childClip(byId.get(parent), origin, clips.get(parent) ?? null);
    placed.set(node.id, at);
    clips.set(node.id, clip);
    items.push({ node, ...at, clip });
  }
  return { root, items };
}

import { screenDescendants, type ScreenNodeView } from '@polaris/doc-model';
import { SCREEN_CONTAINER_TYPES, ScreenNodeType } from '@polaris/schema';
import { type ClipRect, type LayerBox, layerAreas } from '@/editors/canvas';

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

const sceneRect = (clip: ClipRect | undefined): SceneRect | null =>
  clip
    ? {
        x: clip.left,
        y: clip.top,
        width: Math.max(0, clip.right - clip.left),
        height: Math.max(0, clip.bottom - clip.top),
      }
    : null;

/** 화면 캔버스(toCanvasNodes)와 같은 레이어 상자. 내보낼 노드가 0,0 최상위다 */
function layerBox(node: ScreenNodeView, rootId: string): LayerBox {
  const root = node.id === rootId;
  return {
    id: node.id,
    x: root ? 0 : node.x,
    y: root ? 0 : node.y,
    width: node.width,
    height: node.height,
    ...(root || node.parent === null ? {} : { parent: node.parent }),
    ...(node.type === ScreenNodeType.enum.frame ? { clipsChildren: true } : {}),
  };
}

/**
 * 노드와 모든 하위를 그릴 목록으로. 자르기 영역은 화면과 같은 계산(layerAreas)이라 프레임이 자식을 자기 영역으로 자르고,
 * 내보낼 노드 밖은 그림 크기가 자른다. nodes는 selectScreenNodes 순서(부모가 자식보다 앞 = 그리는 순서). 그룹 · 프레임이 아니면 null
 */
export function exportScene(
  nodes: readonly ScreenNodeView[],
  rootId: string,
): ExportScene | null {
  const root = nodes.find((node) => node.id === rootId);
  if (!root || !isExportable(root)) {
    return null;
  }
  const inside = screenDescendants(nodes, rootId);
  const drawn = nodes.filter(
    (node) => node.id === rootId || inside.has(node.id),
  );
  const areas = layerAreas(drawn.map((node) => layerBox(node, rootId)));
  const items = drawn.flatMap((node) => {
    const area = areas.get(node.id);
    return area ? [{ node, ...area.origin, clip: sceneRect(area.clip) }] : [];
  });
  return { root, items };
}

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

/** 내보낼 그림: 이름(파일 이름) · 크기(px) · 그리는 순서(뒤 → 앞) 노드 목록 */
export interface ExportScene {
  readonly name: string;
  readonly width: number;
  readonly height: number;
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

/** 최상위 노드를 옮길 거리(그림 왼쪽 위가 0,0이 되게) */
interface SceneOffset {
  readonly x: number;
  readonly y: number;
}

/** 화면 캔버스(toCanvasNodes)와 같은 레이어 상자. top이면 최상위로 두고 offset만큼 옮긴다 */
function layerBox(
  node: ScreenNodeView,
  top: boolean,
  offset: SceneOffset,
): LayerBox {
  return {
    id: node.id,
    x: top ? node.x + offset.x : node.x,
    y: top ? node.y + offset.y : node.y,
    width: node.width,
    height: node.height,
    ...(top || node.parent === null ? {} : { parent: node.parent }),
    ...(node.type === ScreenNodeType.enum.frame ? { clipsChildren: true } : {}),
  };
}

/** 그릴 노드들 → 그림 목록(자르기 영역은 화면과 같은 계산 layerAreas) */
function sceneItems(
  drawn: readonly ScreenNodeView[],
  isTop: (node: ScreenNodeView) => boolean,
  offset: SceneOffset,
): SceneItem[] {
  const areas = layerAreas(
    drawn.map((node) => layerBox(node, isTop(node), offset)),
  );
  return drawn.flatMap((node) => {
    const area = areas.get(node.id);
    return area ? [{ node, ...area.origin, clip: sceneRect(area.clip) }] : [];
  });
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
  const offset = { x: -root.x, y: -root.y };
  return {
    name: root.name,
    width: root.width,
    height: root.height,
    items: sceneItems(drawn, (node) => node.id === rootId, offset),
  };
}

/** 여백이 양쪽에 있다 */
const BOTH_SIDES = 2;

/**
 * 문서 전체(최상위 노드를 모두 담는 영역 + 둘레 margin)를 그릴 목록으로. 화면 설계 PDF가 쓴다.
 * 노드가 없으면 null
 */
export function documentScene(
  nodes: readonly ScreenNodeView[],
  name: string,
  margin: number,
): ExportScene | null {
  const tops = nodes.filter((node) => node.parent === null);
  if (tops.length === 0) {
    return null;
  }
  const left = Math.min(...tops.map((node) => node.x));
  const top = Math.min(...tops.map((node) => node.y));
  const right = Math.max(...tops.map((node) => node.x + node.width));
  const bottom = Math.max(...tops.map((node) => node.y + node.height));
  return {
    name,
    width: right - left + margin * BOTH_SIDES,
    height: bottom - top + margin * BOTH_SIDES,
    items: sceneItems(nodes, (node) => node.parent === null, {
      x: margin - left,
      y: margin - top,
    }),
  };
}

import type { Edge, Node, Viewport } from '@xyflow/react';
import {
  LOD_FALLBACK_SIZE,
  type ViewMargin,
} from '@/editors/canvas/lib/canvas-config';
import type { CanvasSize } from '@/editors/canvas/lib/canvas-types';
import { boxCenter } from '@/editors/canvas/lib/box-center';
import { canvasNodeBox } from '@/editors/canvas/lib/node-box';
import type { CanvasBox } from '@/editors/canvas/hooks/use-canvas-view';

const HALF = 2;

// 리뷰(2026-12-17): 따로 두던 상자 가운데 계산을 canvas/lib/box-center로 모았다
/** 두 노드를 잇는 선의 자리: 두 노드 가운데의 중간 점 */
function edgeBox(
  edge: Edge,
  nodeById: ReadonlyMap<string, Node>,
): CanvasBox | undefined {
  const source = nodeById.get(edge.source);
  const target = nodeById.get(edge.target);
  if (!source || !target) {
    return undefined;
  }
  const from = boxCenter(canvasNodeBox(source, nodeById, LOD_FALLBACK_SIZE));
  const to = boxCenter(canvasNodeBox(target, nodeById, LOD_FALLBACK_SIZE));
  return {
    x: (from.x + to.x) / HALF,
    y: (from.y + to.y) / HALF,
    width: 0,
    height: 0,
  };
}

/** 하나만 고른 노드 · 선의 자리(캔버스 전체 좌표). 고른 것이 없거나 여럿이면 없다 */
export function selectedBox(
  nodes: readonly Node[],
  edges: readonly Edge[],
): CanvasBox | undefined {
  const pickedNodes = nodes.filter((node) => node.selected);
  const pickedEdges = edges.filter((edge) => edge.selected);
  if (pickedNodes.length + pickedEdges.length !== 1) {
    return undefined;
  }
  const nodeById = new Map(nodes.map((each) => [each.id, each]));
  const [node] = pickedNodes;
  if (node) {
    return canvasNodeBox(node, nodeById, LOD_FALLBACK_SIZE);
  }
  const [edge] = pickedEdges;
  return edge ? edgeBox(edge, nodeById) : undefined;
}

/**
 * 그 자리가 여백 안에 다 보이면 null, 아니면 배율은 그대로 두고 그 자리를 화면 가운데로 옮긴 화면.
 * 가운데로 옮겨야 노드 위 · 옆에 뜨는 막대(예: 흐름 작은 막대)까지 보인다
 */
export function centerIfHidden(
  box: CanvasBox,
  viewport: Viewport,
  size: CanvasSize,
  margin: ViewMargin,
): Viewport | null {
  const { zoom } = viewport;
  const left = box.x * zoom + viewport.x;
  const top = box.y * zoom + viewport.y;
  const shown =
    left >= margin.x &&
    top >= margin.top &&
    left + box.width * zoom <= size.width - margin.x &&
    top + box.height * zoom <= size.height - margin.bottom;
  if (shown) {
    return null;
  }
  const middle = boxCenter(box);
  return {
    x: size.width / HALF - middle.x * zoom,
    y: (margin.top + size.height - margin.bottom) / HALF - middle.y * zoom,
    zoom,
  };
}

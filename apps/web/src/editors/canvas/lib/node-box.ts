import type { Node } from '@xyflow/react';
import type { CanvasSize } from '@/editors/canvas/lib/canvas-types';
import type { CanvasBox } from '@/editors/canvas/hooks/use-canvas-view';

/**
 * 노드의 캔버스 전체 좌표 상자. React Flow 노드 위치는 부모(parentId) 기준이라 조상 위치를 모두 더한다.
 * 아직 재지 않은 노드는 fallback 크기로 본다
 */
export function canvasNodeBox(
  node: Node,
  nodeById: ReadonlyMap<string, Node>,
  fallback: CanvasSize,
): CanvasBox {
  let { x, y } = node.position;
  for (
    let parent = node.parentId ? nodeById.get(node.parentId) : undefined;
    parent;
    parent = parent.parentId ? nodeById.get(parent.parentId) : undefined
  ) {
    x += parent.position.x;
    y += parent.position.y;
  }
  return {
    x,
    y,
    width: node.measured?.width ?? node.width ?? fallback.width,
    height: node.measured?.height ?? node.height ?? fallback.height,
  };
}

/** 노드마다 캔버스 전체 좌표 상자(노드 순서 그대로) */
export function canvasNodeBoxes(
  nodes: readonly Node[],
  fallback: CanvasSize,
): CanvasBox[] {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  return nodes.map((node) => canvasNodeBox(node, nodeById, fallback));
}

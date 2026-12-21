import type { Node } from '@xyflow/react';
import type {
  CanvasPoint,
  CanvasSize,
} from '@/editors/canvas/lib/canvas-types';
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

/** 부모 왼쪽 위 기준 위치를 가진 노드. 최상위는 parent가 없다 */
export interface ParentRelativeNode extends CanvasPoint {
  readonly parent?: string | null;
}

/**
 * 부모 기준 위치 → 캔버스 기준 왼쪽 위. origins에는 부모의 캔버스 기준 왼쪽 위가 먼저 들어 있어야 한다
 * (노드를 부모가 자식보다 앞인 레이어 순서로 돌며 쌓는다). 부모를 못 찾으면 최상위로 본다
 */
export function absoluteOrigin(
  node: ParentRelativeNode,
  origins: ReadonlyMap<string, CanvasPoint>,
): CanvasPoint {
  const base =
    node.parent === null || node.parent === undefined
      ? undefined
      : origins.get(node.parent);
  return { x: (base?.x ?? 0) + node.x, y: (base?.y ?? 0) + node.y };
}

/** 여백이 양쪽에 있다 */
const BOTH_SIDES = 2;

/** 상자들을 모두 담는 사각형에 둘레 margin을 더한다. 상자가 없으면 null */
export function boundsOf(
  boxes: readonly CanvasBox[],
  margin: number,
): CanvasBox | null {
  if (boxes.length === 0) {
    return null;
  }
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return {
    x: left - margin,
    y: top - margin,
    width: right - left + margin * BOTH_SIDES,
    height: bottom - top + margin * BOTH_SIDES,
  };
}

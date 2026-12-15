import type {
  CanvasEdgeHandle,
  CanvasSideHandles,
} from '@/editors/canvas/lib/canvas-types';

/** 노드의 가로 자리(캔버스 px) */
export interface NodeSpan {
  readonly x: number;
  readonly width: number;
}

export type HandleSide = keyof CanvasSideHandles;

export interface EdgeSides {
  readonly source: HandleSide;
  readonly target: HandleSide;
}

const RIGHT_TO_LEFT: EdgeSides = { source: 'right', target: 'left' };
const LEFT_TO_RIGHT: EdgeSides = { source: 'left', target: 'right' };
/** 가로로 겹치면(위아래로 놓임) 같은 쪽 고리 */
const RIGHT_TO_RIGHT: EdgeSides = { source: 'right', target: 'right' };

/**
 * 두 노드 가로 자리 → 선 양 끝이 쓸 쪽. 도착 노드가 오른쪽에 떨어져 있으면 도착 왼쪽으로 들어가고,
 * 왼쪽에 떨어져 있으면 시작 왼쪽에서 나간다. 크기를 모르면 오른쪽끼리
 */
export function facingSides(source?: NodeSpan, target?: NodeSpan): EdgeSides {
  if (!source || !target) {
    return RIGHT_TO_RIGHT;
  }
  if (target.x >= source.x + source.width) {
    return RIGHT_TO_LEFT;
  }
  if (target.x + target.width <= source.x) {
    return LEFT_TO_RIGHT;
  }
  return RIGHT_TO_RIGHT;
}

/** 선 끝 연결점 → React Flow 연결점 id. 한 쌍이면 정한 쪽을 쓴다 */
export function handleOf(
  handle: CanvasEdgeHandle | undefined,
  side: HandleSide,
): string | undefined {
  return handle === undefined || typeof handle === 'string'
    ? handle
    : handle[side];
}

/** 선 끝이 붙을 수 있는 모든 연결점 id(한 쌍이면 둘 다) */
export function handleIds(handle: CanvasEdgeHandle | undefined): string[] {
  if (handle === undefined) {
    return [];
  }
  return typeof handle === 'string' ? [handle] : [handle.left, handle.right];
}

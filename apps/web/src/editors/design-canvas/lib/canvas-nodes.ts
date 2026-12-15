import { type ScreenNodeView, selectScreenNodes } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import type * as Y from 'yjs';
import type { CanvasNodeInput } from '@/editors/canvas';

/** 가로 · 세로 직선은 한 변이 0이다. 크기 0인 상자는 React Flow가 숨기고 누를 수도 없어 잡는 최소 상자(px). 선은 실제 점으로 그린다 */
const MIN_BOX = 1;

/** 그릴 상자 크기(한 변이 0인 선도 보이게) */
export function boxSize(node: Pick<ScreenNodeView, 'width' | 'height'>): {
  width: number;
  height: number;
} {
  return {
    width: Math.max(node.width, MIN_BOX),
    height: Math.max(node.height, MIN_BOX),
  };
}

/**
 * 레이어 트리 → 공통 캔버스 노드. 프레임 = 부모 노드(자식을 자른다), 레이어 순서 = 배열 순서 = 겹침 순서.
 * 위치는 부모 기준이라 React Flow parentId와 그대로 맞는다
 */
export function toCanvasNodes(
  nodes: readonly ScreenNodeView[],
): CanvasNodeInput[] {
  return nodes.map((node) => ({
    id: node.id,
    x: node.x,
    y: node.y,
    ...boxSize(node),
    ...(node.parent === null ? {} : { parent: node.parent }),
    ...(node.type === ScreenNodeType.enum.frame ? { clipsChildren: true } : {}),
  }));
}

export function selectDesignCanvasNodes(doc: Y.Doc): CanvasNodeInput[] {
  return toCanvasNodes(selectScreenNodes(doc));
}

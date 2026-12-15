import type { ScreenNodeView, ScreenPoint } from '@polaris/doc-model';

/** 캔버스 기준 상자(px) */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** 노드 id → 캔버스 기준 상자. nodes는 레이어 순서(부모가 자식보다 앞) */
export function absoluteBoxes(
  nodes: readonly ScreenNodeView[],
): Map<string, Box> {
  const boxes = new Map<string, Box>();
  for (const node of nodes) {
    const parent = node.parent === null ? undefined : boxes.get(node.parent);
    boxes.set(node.id, {
      x: (parent?.x ?? 0) + node.x,
      y: (parent?.y ?? 0) + node.y,
      width: node.width,
      height: node.height,
    });
  }
  return boxes;
}

/** 부모 왼쪽 위(캔버스 기준). 최상위면 원점 */
export function parentOrigin(
  node: ScreenNodeView,
  boxes: ReadonlyMap<string, Box>,
): ScreenPoint {
  const parent = node.parent === null ? undefined : boxes.get(node.parent);
  return { x: parent?.x ?? 0, y: parent?.y ?? 0 };
}

export function intersects(a: Box, b: Box): boolean {
  return (
    a.x <= b.x + b.width &&
    b.x <= a.x + a.width &&
    a.y <= b.y + b.height &&
    b.y <= a.y + a.height
  );
}

export function boxBetween(a: ScreenPoint, b: ScreenPoint): Box {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

/** 상자들을 감싸는 상자. 없으면 undefined */
export function unionBox(boxes: readonly Box[]): Box | undefined {
  if (boxes.length === 0) {
    return undefined;
  }
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width));
  const bottom = Math.max(...boxes.map((b) => b.y + b.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * 고른 것 중 옮기고 크기를 바꿀 노드: 조상이 함께 골라졌으면 빼고(조상과 함께 움직인다) 레이어 순서로
 */
export function topSelected(
  nodes: readonly ScreenNodeView[],
  ids: ReadonlySet<string>,
): ScreenNodeView[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const hasSelectedAncestor = (node: ScreenNodeView): boolean => {
    for (
      let parent = node.parent === null ? undefined : byId.get(node.parent);
      parent;
      parent = parent.parent === null ? undefined : byId.get(parent.parent)
    ) {
      if (ids.has(parent.id)) {
        return true;
      }
    }
    return false;
  };
  return nodes.filter((node) => ids.has(node.id) && !hasSelectedAncestor(node));
}

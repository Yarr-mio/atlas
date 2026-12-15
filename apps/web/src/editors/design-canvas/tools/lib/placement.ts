import {
  roundScreenValue,
  type ScreenNodeView,
  type ScreenPoint,
  type ScreenRect,
} from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';

/** 새 프레임을 놓는 기존 내용 오른쪽 간격(캔버스 px, C10) */
export const FRAME_GAP = 80;

export interface ParentSpot {
  /** 가장 안쪽 프레임. 없으면 최상위 */
  readonly parent: string | null;
  /** 부모 왼쪽 위(캔버스 기준). 최상위면 0,0 */
  readonly origin: ScreenPoint;
}

const TOP_LEVEL: ParentSpot = { parent: null, origin: { x: 0, y: 0 } };

function contains(origin: ScreenPoint, node: ScreenNodeView, at: ScreenPoint) {
  return (
    at.x >= origin.x &&
    at.y >= origin.y &&
    at.x <= origin.x + node.width &&
    at.y <= origin.y + node.height
  );
}

interface Walk {
  readonly origins: Map<string, ScreenPoint>;
  readonly visible: Map<string, boolean>;
}

/** 캔버스 기준 왼쪽 위 */
function originOf(node: ScreenNodeView, walk: Walk): ScreenPoint {
  const base = node.parent === null ? undefined : walk.origins.get(node.parent);
  return { x: (base?.x ?? 0) + node.x, y: (base?.y ?? 0) + node.y };
}

/** 그 자리가 이 노드까지 잘리지 않고 보이는지(프레임만 자른다) */
function shownAt(
  node: ScreenNodeView,
  origin: ScreenPoint,
  at: ScreenPoint,
  walk: Walk,
): boolean {
  const parentShown =
    node.parent === null || walk.visible.get(node.parent) === true;
  return (
    parentShown &&
    (node.type !== ScreenNodeType.enum.frame || contains(origin, node, at))
  );
}

/**
 * 그 자리에 그리면 들어갈 부모: 보이는(위 프레임에 잘리지 않은) 프레임 중 레이어 순서 가장 뒤 = 가장 안쪽 · 가장 앞.
 * nodes는 selectScreenNodes 순서(부모가 자식보다 앞)
 */
export function frameAt(
  nodes: readonly ScreenNodeView[],
  at: ScreenPoint,
): ParentSpot {
  const walk: Walk = { origins: new Map(), visible: new Map() };
  let found = TOP_LEVEL;
  for (const node of nodes) {
    const origin = originOf(node, walk);
    walk.origins.set(node.id, origin);
    const shown = shownAt(node, origin, at, walk);
    walk.visible.set(node.id, shown);
    if (shown && node.type === ScreenNodeType.enum.frame) {
      found = { parent: node.id, origin };
    }
  }
  return found;
}

/** 캔버스 기준 상자 → 문서에 쓸 부모 기준 상자. 배율로 생긴 긴 소수가 남지 않게 소수 둘째 자리로 */
export function inParent(rect: ScreenRect, spot: ParentSpot): ScreenRect {
  return {
    x: roundScreenValue(rect.x - spot.origin.x),
    y: roundScreenValue(rect.y - spot.origin.y),
    width: roundScreenValue(rect.width),
    height: roundScreenValue(rect.height),
  };
}

/** 새 프레임 자리(CV-2 "빈 자리"): 최상위 내용 오른쪽 끝 + 간격, 위쪽 맞춤. 비었으면 원점 */
export function freeFrameSpot(nodes: readonly ScreenNodeView[]): ScreenPoint {
  const roots = nodes.filter((node) => node.parent === null);
  if (roots.length === 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: Math.max(...roots.map((node) => node.x + node.width)) + FRAME_GAP,
    y: Math.min(...roots.map((node) => node.y)),
  };
}

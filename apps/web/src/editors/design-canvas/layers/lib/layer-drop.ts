import {
  screenDescendants,
  type ScreenNodePlace,
  type ScreenNodeView,
} from '@polaris/doc-model';
import { SCREEN_CONTAINER_TYPES } from '@polaris/schema';

/** 끄는 행을 놓을 자리: 대상 행 위 · 아래 사이, 또는 그 안(자식) */
export const LayerDropPosition = {
  Before: 'before',
  After: 'after',
  Inside: 'inside',
} as const;
export type LayerDropPosition =
  (typeof LayerDropPosition)[keyof typeof LayerDropPosition];

export interface LayerDropTarget {
  readonly id: string;
  readonly position: LayerDropPosition;
}

/** 자식을 받는 행에서 위 · 아래 사이로 보는 가장자리 비율. 가운데는 안으로 넣는다 */
const EDGE_RATIO = 0.25;
const HALF = 0.5;
/** 새 부모 안에서는 맨 앞(형제 맨 아래 행)에 선다 */
const LAST = Number.POSITIVE_INFINITY;

export const canContainLayers = (node: ScreenNodeView): boolean =>
  SCREEN_CONTAINER_TYPES.has(node.type);

/** 행 안 세로 자리 비율(0 = 위 끝, 1 = 아래 끝) → 놓을 자리. 프레임 · 그룹만 가운데가 "안"이다 */
export function layerDropPosition(
  ratio: number,
  container: boolean,
): LayerDropPosition {
  if (!container) {
    return ratio < HALF ? LayerDropPosition.Before : LayerDropPosition.After;
  }
  if (ratio < EDGE_RATIO) {
    return LayerDropPosition.Before;
  }
  return ratio > 1 - EDGE_RATIO
    ? LayerDropPosition.After
    : LayerDropPosition.Inside;
}

export interface LayerDropInput {
  readonly nodes: readonly ScreenNodeView[];
  readonly dragged: string;
  readonly target: LayerDropTarget;
  /** 대상 행 아래에 자식 행이 펼쳐져 있다: "아래"는 첫 자식 자리다 */
  readonly expanded: boolean;
}

/** 형제 사이 자리를 끄는 노드를 뺀 형제 목록 기준으로 바꾼다(setScreenNodeOrder · moveScreenNode 기준) */
function siblingSlot(
  dragged: ScreenNodeView,
  over: ScreenNodeView,
  after: boolean,
): number {
  const shift =
    dragged.parent === over.parent && dragged.index < over.index ? 1 : 0;
  return over.index - shift + (after ? 1 : 0);
}

function placeOf(
  dragged: ScreenNodeView,
  over: ScreenNodeView,
  { target, expanded }: LayerDropInput,
): ScreenNodePlace | null {
  if (target.position === LayerDropPosition.Inside) {
    return canContainLayers(over) ? { parent: over.id, index: LAST } : null;
  }
  if (target.position === LayerDropPosition.After && expanded) {
    return { parent: over.id, index: 0 };
  }
  return {
    parent: over.parent,
    index: siblingSlot(
      dragged,
      over,
      target.position === LayerDropPosition.After,
    ),
  };
}

const isSamePlace = (node: ScreenNodeView, place: ScreenNodePlace) =>
  place.parent === node.parent &&
  Math.min(place.index, node.siblingCount - 1) === node.index;

/**
 * 끄는 행을 대상 자리에 놓으면 갈 새 자리(CV-34). 자기 자신 · 자기 하위 · 자식을 못 받는 종류 안이거나
 * 지금 자리 그대로면 null
 */
export function layerDropPlace(input: LayerDropInput): ScreenNodePlace | null {
  const { nodes, dragged, target } = input;
  const node = nodes.find((n) => n.id === dragged);
  const over = nodes.find((n) => n.id === target.id);
  if (
    !node ||
    !over ||
    over.id === dragged ||
    screenDescendants(nodes, dragged).has(over.id)
  ) {
    return null;
  }
  const place = placeOf(node, over, input);
  return place && !isSamePlace(node, place) ? place : null;
}

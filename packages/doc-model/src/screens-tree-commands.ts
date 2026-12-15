import { generateKeyBetween } from 'fractional-indexing';
import type * as Y from 'yjs';
import {
  canContainScreenNodes,
  liveScreenNode,
  roundScreenValue,
  ScreenKey,
} from './screens-structure.ts';
import {
  screenAbsolutePosition,
  screenDescendants,
  type ScreenNodeView,
  selectScreenNodes,
} from './screens-tree.ts';
import { itemsOf, ItemKey } from './structure.ts';

/** 부모로 고를 수 있는지: 살아 있는 프레임 · 그룹이고 자기 자신 · 자기 하위가 아니다. null은 최상위 */
export function canSetScreenParent(
  doc: Y.Doc,
  id: string,
  parent: string | null,
): boolean {
  if (!liveScreenNode(doc, id) || !canContainScreenNodes(doc, parent)) {
    return false;
  }
  return (
    parent === null ||
    (parent !== id &&
      !screenDescendants(selectScreenNodes(doc), id).has(parent))
  );
}

/** 두 pos 사이 키. 같은 pos(동시 삽입)면 아래쪽 경계를 비운다 */
function keyBetween(lower: string | null, upper: string | null): string {
  return lower !== null && upper !== null && lower >= upper
    ? generateKeyBetween(null, upper)
    : generateKeyBetween(lower, upper);
}

function posOf(doc: Y.Doc, node: ScreenNodeView | undefined): string | null {
  if (!node) {
    return null;
  }
  return String(itemsOf(doc).get(node.id)?.get(ItemKey.Pos) ?? '') || null;
}

/** 형제 사이 pos: index 자리(0 = 맨 뒤)에 서게 한다 */
interface SiblingSlot {
  readonly id: string;
  readonly parent: string | null;
  readonly index: number;
}

function posAt(
  doc: Y.Doc,
  nodes: readonly ScreenNodeView[],
  { id, parent, index }: SiblingSlot,
): string {
  const siblings = nodes.filter(
    (node) => node.parent === parent && node.id !== id,
  );
  const at = Math.max(0, Math.min(index, siblings.length));
  return keyBetween(posOf(doc, siblings[at - 1]), posOf(doc, siblings[at]));
}

/** 레이어 트리 안 새 자리: 부모(null = 최상위)와 그 형제 사이 자리(0 = 맨 뒤) */
export interface ScreenNodePlace {
  readonly parent: string | null;
  readonly index: number;
}

/**
 * 부모와 형제 사이 자리를 한 번에 바꾼다(CV-34 끌기 한 번 = ⌘Z 한 번). 캔버스에서 보이는 자리는 그대로 둔다
 * (부모 기준 위치를 다시 계산). 고를 수 없는 부모(자기 자신 · 하위 · 프레임 · 그룹이 아닌 것)면 false
 */
export function moveScreenNode(
  doc: Y.Doc,
  id: string,
  { parent, index }: ScreenNodePlace,
  origin?: unknown,
): boolean {
  const item = liveScreenNode(doc, id);
  if (!item || !canSetScreenParent(doc, id, parent)) {
    return false;
  }
  const nodes = selectScreenNodes(doc);
  const own = screenAbsolutePosition(nodes, id);
  const base =
    parent === null ? { x: 0, y: 0 } : screenAbsolutePosition(nodes, parent);
  const pos = posAt(doc, nodes, { id, parent, index });
  doc.transact(() => {
    item.set(ScreenKey.Parent, parent);
    item.set(ItemKey.Pos, pos);
    item.set(ItemKey.X, roundScreenValue(own.x - base.x));
    item.set(ItemKey.Y, roundScreenValue(own.y - base.y));
  }, origin);
  return true;
}

/**
 * 부모를 바꾼다. 캔버스에서 보이는 자리는 그대로 두고(부모 기준 위치를 다시 계산) 새 부모의 맨 앞에 선다.
 * 고를 수 없는 부모(자기 자신 · 하위 · 프레임 · 그룹이 아닌 것)면 false
 */
export function setScreenNodeParent(
  doc: Y.Doc,
  id: string,
  parent: string | null,
  origin?: unknown,
): boolean {
  return moveScreenNode(
    doc,
    id,
    { parent, index: Number.POSITIVE_INFINITY },
    origin,
  );
}

/**
 * 형제 사이 겹침 순서를 바꾼다: index 자리(0 = 맨 뒤, 형제 수 - 1 = 맨 앞)에 선다(CV-23 · CV-34).
 * 범위를 넘으면 끝에 선다. 없는 노드면 false
 */
export function setScreenNodeOrder(
  doc: Y.Doc,
  id: string,
  index: number,
  origin?: unknown,
): boolean {
  const item = liveScreenNode(doc, id);
  const nodes = selectScreenNodes(doc);
  const node = nodes.find((n) => n.id === id);
  if (!item || !node) {
    return false;
  }
  const pos = posAt(doc, nodes, { id, parent: node.parent, index });
  doc.transact(() => item.set(ItemKey.Pos, pos), origin);
  return true;
}

/**
 * 한 부모 아래 형제 순서를 order대로(0 = 맨 뒤) 바꾼다(CV-23 겹침 순서). order에 없는 형제는 그 뒤에 남는다.
 * 제자리인 노드는 쓰지 않는다. 한 트랜잭션
 */
export function setScreenSiblingOrder(
  doc: Y.Doc,
  parent: string | null,
  order: readonly string[],
  origin?: unknown,
): void {
  doc.transact(() => {
    order.forEach((id, index) => {
      const siblings = selectScreenNodes(doc).filter(
        (node) => node.parent === parent,
      );
      if (siblings[index]?.id !== id && siblings.some((s) => s.id === id)) {
        setScreenNodeOrder(doc, id, index, origin);
      }
    });
  }, origin);
}

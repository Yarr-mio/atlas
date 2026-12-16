import { ImageRegion, ScreenNodeType } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  isScreenDescription,
  isScreenNode,
  REGION_KEYS,
  rootFrame,
  ScreenDescriptionKey,
} from './screens-descriptions.ts';
import { type ScreenNodeView, selectScreenNodes } from './screens-tree.ts';
import { isLive, type ItemMap, itemsOf, textAt } from './structure.ts';

function liveDescription(doc: Y.Doc, id: string): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  return item && isScreenDescription(item) && isLive(item) ? item : undefined;
}

function nodesById(doc: Y.Doc): Map<string, ScreenNodeView> {
  return new Map(selectScreenNodes(doc).map((node) => [node.id, node]));
}

/** 핀이 붙을 요소(살아 있고 최상위 프레임이 아닌 노드)인지 */
function isElement(node: ScreenNodeView | undefined): node is ScreenNodeView {
  return node !== undefined && !isScreenNode(node);
}

function clearRegion(item: ItemMap): void {
  Object.values(REGION_KEYS).forEach((key) => item.delete(key));
}

/** 디스크립션 대상을 바꾼다. 다른 이미지를 가리키게 되므로 이미지 영역은 지운다 */
function retarget(
  doc: Y.Doc,
  item: ItemMap,
  element: string,
  origin?: unknown,
): void {
  doc.transact(() => {
    item.set(ScreenDescriptionKey.Target, element);
    clearRegion(item);
  }, origin);
}

/**
 * `기존 설명 연결`(SP-4): 화면 디스크립션(최상위 프레임에 붙은 핀 없는 설명)을 그 화면 안 요소에 잇는다. 이으면 그 요소의
 * 번호 핀이 된다. 이미 요소에 이어진 설명은 막는다(false). 대상이 그 화면 안 요소가 아니어도 false
 */
export function connectScreenDescription(
  doc: Y.Doc,
  id: string,
  element: string,
  origin?: unknown,
): boolean {
  const item = liveDescription(doc, id);
  const byId = nodesById(doc);
  const current = item
    ? byId.get(textAt(item, ScreenDescriptionKey.Target))
    : undefined;
  if (!item || !current || !isScreenNode(current)) {
    return false;
  }
  if (
    !isElement(byId.get(element)) ||
    rootFrame(byId, element) !== current.id
  ) {
    return false;
  }
  retarget(doc, item, element, origin);
  return true;
}

/**
 * `설명 다시 연결`(SP-4): 요소에 이어진 설명을 같은 화면(프레임 밖이면 프레임 밖)의 다른 요소로 옮긴다.
 * 화면 디스크립션 · 같은 요소 · 다른 화면 · 요소가 아닌 대상은 false
 */
export function reconnectScreenDescription(
  doc: Y.Doc,
  id: string,
  element: string,
  origin?: unknown,
): boolean {
  const item = liveDescription(doc, id);
  const byId = nodesById(doc);
  const currentId = item ? textAt(item, ScreenDescriptionKey.Target) : '';
  if (
    !item ||
    currentId === element ||
    !isElement(byId.get(currentId)) ||
    !isElement(byId.get(element)) ||
    rootFrame(byId, currentId) !== rootFrame(byId, element)
  ) {
    return false;
  }
  retarget(doc, item, element, origin);
  return true;
}

/**
 * 이미지 영역 지정(SP-5): 이미지 노드에 붙은 설명이 이미지 일부(왼쪽 · 위 · 너비 · 높이 %)를 가리키게 한다.
 * null이면 영역을 지워 이미지 전체를 가리킨다. 이미지 설명이 아니거나 영역이 맞지 않으면 false
 */
export function setDescriptionRegion(
  doc: Y.Doc,
  id: string,
  region: ImageRegion | null,
  origin?: unknown,
): boolean {
  const item = liveDescription(doc, id);
  const target = item
    ? nodesById(doc).get(textAt(item, ScreenDescriptionKey.Target))
    : undefined;
  if (!item || target?.type !== ScreenNodeType.enum.image) {
    return false;
  }
  if (region === null) {
    doc.transact(() => clearRegion(item), origin);
    return true;
  }
  const parsed = ImageRegion.safeParse(region);
  if (!parsed.success) {
    return false;
  }
  doc.transact(() => {
    item.set(REGION_KEYS.left, parsed.data.left);
    item.set(REGION_KEYS.top, parsed.data.top);
    item.set(REGION_KEYS.width, parsed.data.width);
    item.set(REGION_KEYS.height, parsed.data.height);
  }, origin);
  return true;
}

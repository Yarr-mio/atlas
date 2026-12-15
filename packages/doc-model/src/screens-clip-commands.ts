import {
  SCREEN_CLIP_FORMAT,
  type ScreenClip,
  ScreenClickAction,
  type ScreenClipNode,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { setScreenClickAction } from './screens-click.ts';
import {
  type AddScreenNodeInput,
  addScreenNode,
  updateScreenNode,
} from './screens-commands.ts';
import {
  canContainScreenNodes,
  type ScreenPoint,
} from './screens-structure.ts';
import {
  screenAbsolutePosition,
  screenDescendants,
  type ScreenNodeView,
  selectScreenNodes,
  topScreenNodes,
} from './screens-tree.ts';
import { setScreenNodeOrder } from './screens-tree-commands.ts';

const ORIGIN_POINT: ScreenPoint = { x: 0, y: 0 };

function typeFields(
  node: ScreenNodeView,
): Partial<
  Pick<ScreenClipNode, 'points' | 'text' | 'asset' | 'screenId' | 'screenPath'>
> {
  return {
    ...(node.points ? { points: [...node.points] } : {}),
    ...(node.text !== undefined ? { text: node.text } : {}),
    ...(node.asset !== undefined ? { asset: node.asset } : {}),
    ...(node.screenId ? { screenId: node.screenId } : {}),
    ...(node.screenPath ? { screenPath: node.screenPath } : {}),
  };
}

function clipNode(
  node: ScreenNodeView,
  root: boolean,
  at: ScreenPoint,
): ScreenClipNode {
  return {
    id: node.id,
    parent: root ? null : node.parent,
    type: node.type,
    name: node.name,
    x: root ? at.x : node.x,
    y: root ? at.y : node.y,
    width: node.width,
    height: node.height,
    design: node.design,
    ...typeFields(node),
    ...(node.clickAction ? { clickAction: node.clickAction } : {}),
    ...(node.clickTarget ? { clickTarget: node.clickTarget } : {}),
  };
}

/**
 * 고른 노드와 모든 하위를 클립보드 내용으로(CV-21). 조상이 함께 골랐으면 조상째 담는다.
 * 맨 위 노드의 자리는 캔버스 기준. 고른 것이 없으면 null
 */
export function copyScreenNodes(
  nodes: readonly ScreenNodeView[],
  ids: Iterable<string>,
): ScreenClip | null {
  const tops = topScreenNodes(nodes, ids);
  if (tops.length === 0) {
    return null;
  }
  const roots = new Set(tops.map((node) => node.id));
  const inside = new Set(roots);
  tops.forEach((top) =>
    screenDescendants(nodes, top.id).forEach((id) => inside.add(id)),
  );
  return {
    format: SCREEN_CLIP_FORMAT,
    nodes: nodes
      .filter((node) => inside.has(node.id))
      .map((node) =>
        clipNode(
          node,
          roots.has(node.id),
          roots.has(node.id)
            ? screenAbsolutePosition(nodes, node.id)
            : ORIGIN_POINT,
        ),
      ),
  };
}

/** 붙여 넣을 자리: 부모(null = 최상위, 담을 수 없으면 최상위)와 클립 자리에 더할 거리 */
export interface ScreenPastePlace {
  readonly parent: string | null;
  readonly offset: ScreenPoint;
}

function addInput(
  node: ScreenClipNode,
  parent: string | null,
  at: ScreenPoint,
): AddScreenNodeInput {
  return {
    type: node.type,
    parent,
    name: node.name,
    rect: { x: at.x, y: at.y, width: node.width, height: node.height },
    ...(node.points ? { points: node.points } : {}),
    ...(node.text !== undefined ? { text: node.text } : {}),
    ...(node.asset !== undefined ? { asset: node.asset } : {}),
  };
}

function frameFields(node: ScreenClipNode) {
  return node.type === ScreenNodeType.enum.frame
    ? {
        ...(node.screenId !== undefined ? { screenId: node.screenId } : {}),
        ...(node.screenPath !== undefined
          ? { screenPath: node.screenPath }
          : {}),
      }
    : {};
}

/** 클릭 동작은 다 만든 뒤 잇는다. 대상이 클립 안이면 새 노드로, 없는 화면이면 버린다(setScreenClickAction이 거른다) */
function restoreClicks(
  doc: Y.Doc,
  clip: ScreenClip,
  ids: ReadonlyMap<string, string>,
  origin: unknown,
): void {
  for (const node of clip.nodes) {
    const id = ids.get(node.id);
    if (!id || !node.clickAction) {
      continue;
    }
    if (node.clickAction === ScreenClickAction.enum.back) {
      setScreenClickAction(doc, id, { action: node.clickAction }, origin);
    } else if (node.clickTarget) {
      const target = ids.get(node.clickTarget) ?? node.clickTarget;
      setScreenClickAction(
        doc,
        id,
        { action: node.clickAction, target },
        origin,
      );
    }
  }
}

/**
 * 클립보드 내용을 새 노드로 만든다(CV-21): 그룹 · 하위 레이어 · 디자인 속성 · 클릭 동작 그대로, 새 id로.
 * 맨 위 노드는 부모의 맨 앞에 선다. 한 트랜잭션이라 ⌘Z 한 번. 새 맨 위 노드 id
 */
export function pasteScreenClip(
  doc: Y.Doc,
  clip: ScreenClip,
  place: ScreenPastePlace,
  origin?: unknown,
): string[] {
  const parent = canContainScreenNodes(doc, place.parent) ? place.parent : null;
  const base =
    parent === null
      ? ORIGIN_POINT
      : screenAbsolutePosition(selectScreenNodes(doc), parent);
  const ids = new Map<string, string>();
  const roots: string[] = [];
  doc.transact(() => {
    for (const node of clip.nodes) {
      const inner = node.parent === null ? undefined : ids.get(node.parent);
      const at =
        inner === undefined
          ? {
              x: node.x + place.offset.x - base.x,
              y: node.y + place.offset.y - base.y,
            }
          : node;
      const id = addScreenNode(
        doc,
        addInput(node, inner ?? parent, at),
        origin,
      );
      if (id === null) {
        continue;
      }
      ids.set(node.id, id);
      if (inner === undefined) {
        roots.push(id);
      }
      updateScreenNode(
        doc,
        id,
        { ...node.design, ...frameFields(node) },
        origin,
      );
    }
    restoreClicks(doc, clip, ids, origin);
  }, origin);
  return roots;
}

/**
 * 복제(CV-21 ⌘D · CV-12 Option/Alt 끌기): 고른 노드를 하위째 같은 부모에 offset만큼 옮겨 만들고 원본 바로 앞에 세운다.
 * 시작 화면은 가져가지 않는다. 한 트랜잭션. 원본 순서대로 새 노드 id
 */
export function duplicateScreenNodes(
  doc: Y.Doc,
  ids: Iterable<string>,
  offset: ScreenPoint,
  origin?: unknown,
): string[] {
  const nodes = selectScreenNodes(doc);
  const copies: string[] = [];
  doc.transact(() => {
    for (const top of topScreenNodes(nodes, ids)) {
      const clip = copyScreenNodes(nodes, [top.id]);
      const [copy] = clip
        ? pasteScreenClip(doc, clip, { parent: top.parent, offset }, origin)
        : [];
      const now = selectScreenNodes(doc).find((node) => node.id === top.id);
      if (copy && now) {
        setScreenNodeOrder(doc, copy, now.index + 1, origin);
        copies.push(copy);
      }
    }
  }, origin);
  return copies;
}

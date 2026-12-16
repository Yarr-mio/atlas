import { ScreenClickAction, ScreenNodeType } from '@polaris/schema';
import type * as Y from 'yjs';
import { liveScreenNode, ScreenKey } from './screens-structure.ts';
import {
  type ScreenNodeView,
  selectScreenNodes,
  selectStoryboardFrames,
} from './screens-tree.ts';

/** 클릭 동작(CV-32). 이동은 최상위 프레임(스토리보드 카드)으로 */
export type ScreenClick =
  | { readonly action: typeof ScreenClickAction.enum.none }
  | { readonly action: typeof ScreenClickAction.enum.back }
  | {
      readonly action: typeof ScreenClickAction.enum.navigate;
      readonly target: string;
    };

const NO_CLICK: ScreenClick = { action: ScreenClickAction.enum.none };

/** 노드를 감싼 가장 가까운 프레임. 없으면(프레임 밖 요소 · 최상위 프레임) null */
export function screenFrameOf(
  nodes: readonly ScreenNodeView[],
  id: string,
): ScreenNodeView | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (
    let parent = byId.get(byId.get(id)?.parent ?? '');
    parent;
    parent = byId.get(parent.parent ?? '')
  ) {
    if (parent.type === ScreenNodeType.enum.frame) {
      return parent;
    }
  }
  return null;
}

const isTarget = (nodes: readonly ScreenNodeView[], id: string) =>
  selectStoryboardFrames(nodes).some((frame) => frame.id === id);

/**
 * 화면 흐름 미리보기 시작 화면(PV-1): 시작 화면으로 지정한 카드 프레임, 없으면 첫 카드 프레임(레이어 순서).
 * 시작 표시가 프레임 안 프레임에 있으면 카드가 아니라 무시한다. 카드가 없으면 null
 */
export function previewStartFrame(
  nodes: readonly ScreenNodeView[],
): ScreenNodeView | null {
  const frames = selectStoryboardFrames(nodes);
  return frames.find((frame) => frame.start) ?? frames[0] ?? null;
}

/**
 * 노드의 클릭 동작. 프레임 밖 요소, 대상이 지워졌거나 최상위 프레임이 아닌 이동은 동작 없음으로 본다(R-6)
 */
export function screenClickAction(
  nodes: readonly ScreenNodeView[],
  id: string,
): ScreenClick {
  const node = nodes.find((item) => item.id === id);
  if (!node || !screenFrameOf(nodes, id)) {
    return NO_CLICK;
  }
  if (node.clickAction === ScreenClickAction.enum.back) {
    return { action: ScreenClickAction.enum.back };
  }
  if (
    node.clickAction === ScreenClickAction.enum.navigate &&
    node.clickTarget !== undefined &&
    isTarget(nodes, node.clickTarget)
  ) {
    return {
      action: ScreenClickAction.enum.navigate,
      target: node.clickTarget,
    };
  }
  return NO_CLICK;
}

/**
 * 클릭 동작을 바꾼다(CV-32, ⌘Z 대상). 프레임 안 요소만, 이동 대상은 살아 있는 최상위 프레임만.
 * 아니면 false
 */
export function setScreenClickAction(
  doc: Y.Doc,
  id: string,
  click: ScreenClick,
  origin?: unknown,
): boolean {
  const item = liveScreenNode(doc, id);
  const nodes = selectScreenNodes(doc);
  const valid =
    item !== undefined &&
    screenFrameOf(nodes, id) !== null &&
    (click.action !== ScreenClickAction.enum.navigate ||
      isTarget(nodes, click.target));
  if (!valid) {
    return false;
  }
  doc.transact(() => {
    if (click.action === ScreenClickAction.enum.none) {
      item.delete(ScreenKey.ClickAction);
    } else {
      item.set(ScreenKey.ClickAction, click.action);
    }
    if (click.action === ScreenClickAction.enum.navigate) {
      item.set(ScreenKey.ClickTarget, click.target);
    } else if (item.get(ScreenKey.ClickTarget) !== undefined) {
      item.delete(ScreenKey.ClickTarget);
    }
  }, origin);
  return true;
}

import { SCREEN_CONTAINER_TYPES, ScreenNodeType } from '@polaris/schema';
import type * as Y from 'yjs';
import { addScreenNode, deleteScreenNodes } from './screens-commands.ts';
import { roundScreenValue, type ScreenPoint } from './screens-structure.ts';
import {
  screenAbsolutePosition,
  type ScreenNodeView,
  selectScreenNodes,
  topScreenNodes,
} from './screens-tree.ts';
import { moveScreenNode, setScreenNodeOrder } from './screens-tree-commands.ts';

/** 묶을 때 만드는 상자 종류: 그룹(⌘G) · 프레임(⌘⌥G) */
export type ScreenWrapType =
  typeof ScreenNodeType.enum.group | typeof ScreenNodeType.enum.frame;

/** 묶인 노드들을 감싸는 상자(부모 기준) */
function wrapRect(
  nodes: readonly ScreenNodeView[],
  picked: readonly ScreenNodeView[],
  base: ScreenPoint,
) {
  const boxes = picked.map((node) => ({
    ...screenAbsolutePosition(nodes, node.id),
    width: node.width,
    height: node.height,
  }));
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return {
    x: roundScreenValue(left - base.x),
    y: roundScreenValue(top - base.y),
    width: roundScreenValue(right - left),
    height: roundScreenValue(bottom - top),
  };
}

/**
 * 고른 노드를 그룹 · 프레임으로 묶는다(CV-22). 묶음은 감싸는 자리에 맨 앞 노드 바로 앞에 서고, 노드는 순서 · 캔버스 위 자리 그대로
 * 그 안으로 간다. 부모가 서로 다르면 묶지 않는다(null). 한 트랜잭션. 새 묶음 id
 */
export function groupScreenNodes(
  doc: Y.Doc,
  ids: Iterable<string>,
  type: ScreenWrapType,
  origin?: unknown,
): string | null {
  const nodes = selectScreenNodes(doc);
  const picked = topScreenNodes(nodes, ids);
  const parent = picked[0]?.parent ?? null;
  if (picked.length === 0 || picked.some((node) => node.parent !== parent)) {
    return null;
  }
  const base =
    parent === null ? { x: 0, y: 0 } : screenAbsolutePosition(nodes, parent);
  const front = Math.max(...picked.map((node) => node.index));
  let wrapper: string | null = null;
  doc.transact(() => {
    wrapper = addScreenNode(
      doc,
      {
        type,
        parent,
        rect: wrapRect(nodes, picked, base),
        ...(type === ScreenNodeType.enum.group ? { name: '' } : {}),
      },
      origin,
    );
    if (wrapper === null) {
      return;
    }
    setScreenNodeOrder(doc, wrapper, front + 1, origin);
    for (const node of picked) {
      moveScreenNode(
        doc,
        node.id,
        { parent: wrapper, index: Number.POSITIVE_INFINITY },
        origin,
      );
    }
  }, origin);
  return wrapper;
}

/**
 * 묶음 해제(CV-22 ⌘⇧G): 고른 그룹 · 프레임의 자식을 순서 · 캔버스 위 자리 그대로 그 자리로 꺼내고 묶음은 지운다.
 * 그룹 · 프레임이 아닌 노드는 건너뛴다. 한 트랜잭션. 꺼낸 노드 id
 */
export function ungroupScreenNodes(
  doc: Y.Doc,
  ids: Iterable<string>,
  origin?: unknown,
): string[] {
  const wanted = new Set(ids);
  const released: string[] = [];
  doc.transact(() => {
    const wrappers = selectScreenNodes(doc).filter(
      (node) => wanted.has(node.id) && SCREEN_CONTAINER_TYPES.has(node.type),
    );
    for (const { id } of wrappers) {
      const now = selectScreenNodes(doc);
      const wrapper = now.find((node) => node.id === id);
      if (!wrapper) {
        continue;
      }
      const kids = now.filter((node) => node.parent === id);
      kids.forEach((kid, offset) =>
        moveScreenNode(
          doc,
          kid.id,
          { parent: wrapper.parent, index: wrapper.index + offset },
          origin,
        ),
      );
      deleteScreenNodes(doc, [id], origin);
      released.push(...kids.map((kid) => kid.id));
    }
  }, origin);
  return released;
}

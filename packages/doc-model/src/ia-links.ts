import { IaLinkDirection } from '@polaris/schema';
import type * as Y from 'yjs';
import { IaKey, isIaLink, isIaNode, liveIaNode } from './ia-structure.ts';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

/** 이동 연결(IA-8). 끝 노드가 살아 있을 때만 보인다 */
export interface IaLinkView {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly title: string;
  readonly direction: IaLinkDirection;
}

const textAt = (item: ItemMap, key: string): string => {
  const value = item.get(key);
  return typeof value === 'string' ? value : '';
};

function toLink(id: string, item: ItemMap): IaLinkView {
  const direction = IaLinkDirection.safeParse(item.get(IaKey.Direction));
  return {
    id,
    from: textAt(item, IaKey.From),
    to: textAt(item, IaKey.To),
    title: textAt(item, IaKey.Title),
    direction: direction.success
      ? direction.data
      : IaLinkDirection.enum.one_way,
  };
}

/** 살아 있는 이동 연결 항목(끝이 지워졌는지는 보지 않는다) */
export function liveIaLinkEntries(doc: Y.Doc): [string, ItemMap][] {
  return [...itemsOf(doc).entries()].filter(
    ([, item]) => isIaLink(item) && item.get(ItemKey.Deleted) !== true,
  );
}

/** 보이는 이동 연결을 만든 순서대로. 끝 노드가 지워진 연결은 숨는다 */
export function selectIaLinks(doc: Y.Doc): IaLinkView[] {
  return liveIaLinkEntries(doc)
    .sort(([a, x], [b, y]) => {
      const p = textAt(x, ItemKey.Pos);
      const q = textAt(y, ItemKey.Pos);
      return p === q ? (a < b ? -1 : 1) : p < q ? -1 : 1;
    })
    .map(([id, item]) => toLink(id, item))
    .filter(
      (link) =>
        liveIaNode(doc, link.from) !== undefined &&
        liveIaNode(doc, link.to) !== undefined,
    );
}

export interface IaSummary {
  readonly nodeCount: number;
  readonly linkCount: number;
}

/** 왼쪽 아래 개수(IA-T) */
export function selectIaSummary(doc: Y.Doc): IaSummary {
  let nodeCount = 0;
  for (const item of itemsOf(doc).values()) {
    if (isIaNode(item) && item.get(ItemKey.Deleted) !== true) {
      nodeCount += 1;
    }
  }
  return { nodeCount, linkCount: selectIaLinks(doc).length };
}

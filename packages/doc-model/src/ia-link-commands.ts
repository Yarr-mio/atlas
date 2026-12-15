import { IaItemType, IaLinkDirection } from '@polaris/schema';
import type * as Y from 'yjs';
import { deleteItem, insertItem } from './commands.ts';
import { liveIaLinkEntries } from './ia-links.ts';
import { IaKey, isIaLink, liveIaNode } from './ia-structure.ts';
import { itemsOf, ItemKey, type ItemFields } from './structure.ts';

export interface IaLinkEnds {
  readonly from: string;
  readonly to: string;
}

export interface AddIaLinkInput extends IaLinkEnds {
  readonly title?: string;
  readonly direction?: IaLinkDirection;
}

/** 이을 수 있는지: 두 끝이 서로 다른 살아 있는 노드다 */
export function canLinkIa(doc: Y.Doc, { from, to }: IaLinkEnds): boolean {
  return (
    from !== to &&
    liveIaNode(doc, from) !== undefined &&
    liveIaNode(doc, to) !== undefined
  );
}

/** 이동 연결을 만든다(IA-8). 기본은 이름 없는 단방향. 이을 수 없으면 null */
export function addIaLink(
  doc: Y.Doc,
  input: AddIaLinkInput,
  origin?: unknown,
): string | null {
  if (!canLinkIa(doc, input)) {
    return null;
  }
  const id = crypto.randomUUID();
  insertItem(
    doc,
    {
      id,
      fields: {
        [IaKey.Type]: IaItemType.enum.ia_link,
        [IaKey.From]: input.from,
        [IaKey.To]: input.to,
        [IaKey.Title]: input.title ?? '',
        [IaKey.Direction]: input.direction ?? IaLinkDirection.enum.one_way,
      },
    },
    origin,
  );
  return id;
}

export interface IaLinkPatch {
  readonly title?: string;
  readonly direction?: IaLinkDirection;
  readonly from?: string;
  readonly to?: string;
}

function liveLink(doc: Y.Doc, id: string) {
  const item = itemsOf(doc).get(id);
  return item && isIaLink(item) && item.get(ItemKey.Deleted) !== true
    ? item
    : undefined;
}

/** 이름 · 방향 · 출발 · 도착을 고친다(IA-9). 없는 연결이거나 끝이 맞지 않으면 false */
export function updateIaLink(
  doc: Y.Doc,
  id: string,
  patch: IaLinkPatch,
  origin?: unknown,
): boolean {
  const item = liveLink(doc, id);
  if (!item) {
    return false;
  }
  const ends = {
    from: patch.from ?? String(item.get(IaKey.From)),
    to: patch.to ?? String(item.get(IaKey.To)),
  };
  if (
    (patch.from !== undefined || patch.to !== undefined) &&
    !canLinkIa(doc, ends)
  ) {
    return false;
  }
  const fields: ItemFields = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  );
  doc.transact(() => {
    for (const [key, value] of Object.entries(fields)) {
      item.set(key, value);
    }
  }, origin);
  return true;
}

/** 이동 연결을 지운다(IA-9 `연결 삭제`). 없는 연결이면 false */
export function deleteIaLink(
  doc: Y.Doc,
  id: string,
  origin?: unknown,
): boolean {
  return liveLink(doc, id) !== undefined && deleteItem(doc, id, origin);
}

/** 노드에 걸린 이동 연결을 모두 지운다(항목 삭제와 같은 트랜잭션에서 부른다) */
export function deleteIaLinksOf(doc: Y.Doc, nodeId: string): void {
  for (const [, item] of liveIaLinkEntries(doc)) {
    if (item.get(IaKey.From) === nodeId || item.get(IaKey.To) === nodeId) {
      item.set(ItemKey.Deleted, true);
    }
  }
}

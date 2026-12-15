import { IaItemType, IaNodeKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

/** IA 항목 칸 이름(@polaris/schema IaItem과 같다) */
export const IaKey = {
  Type: 'type',
  Title: 'title',
  Kind: 'kind',
  Parent: 'parent',
  From: 'from',
  To: 'to',
  Direction: 'direction',
} as const;

/** 저장된 노드 하나. 지운 노드도 담는다(지운 상위를 건너 올라가려고) */
export interface IaNodeRecord {
  readonly id: string;
  readonly pos: string;
  readonly title: string;
  readonly kind: IaNodeKind;
  readonly parent: string | null;
  readonly live: boolean;
}

const textAt = (item: ItemMap, key: string): string => {
  const value = item.get(key);
  return typeof value === 'string' ? value : '';
};

function toRecord(id: string, item: ItemMap): IaNodeRecord {
  const kind = IaNodeKind.safeParse(item.get(IaKey.Kind));
  const parent = item.get(IaKey.Parent);
  return {
    id,
    pos: textAt(item, ItemKey.Pos),
    title: textAt(item, IaKey.Title),
    kind: kind.success ? kind.data : IaNodeKind.enum.detail,
    parent: typeof parent === 'string' ? parent : null,
    live: item.get(ItemKey.Deleted) !== true,
  };
}

export function isIaNode(item: ItemMap): boolean {
  return item.get(IaKey.Type) === IaItemType.enum.ia_node;
}

export function isIaLink(item: ItemMap): boolean {
  return item.get(IaKey.Type) === IaItemType.enum.ia_link;
}

/** 모든 노드(지운 것 포함) id → 기록 */
export function iaNodeRecords(doc: Y.Doc): Map<string, IaNodeRecord> {
  const records = new Map<string, IaNodeRecord>();
  for (const [id, item] of itemsOf(doc).entries()) {
    if (isIaNode(item)) {
      records.set(id, toRecord(id, item));
    }
  }
  return records;
}

/** pos 순, 같은 pos(동시 삽입)는 id 순 */
export function byPos(a: IaNodeRecord, b: IaNodeRecord): number {
  if (a.pos !== b.pos) {
    return a.pos < b.pos ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function liveIaNode(doc: Y.Doc, id: string): ItemMap | undefined {
  const item = itemsOf(doc).get(id);
  return item && isIaNode(item) && item.get(ItemKey.Deleted) !== true
    ? item
    : undefined;
}

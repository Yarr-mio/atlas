import type * as Y from 'yjs';
import {
  itemsOf,
  ItemKey,
  type ItemMap,
  type ItemValue,
  MANAGED_ITEM_KEYS,
  metaOf,
  SCHEMA_VERSION_KEY,
} from './structure.ts';

/** 선택 함수가 돌려주는 항목. Y 타입이 아닌 평범한 값이다 */
export interface ItemView {
  readonly id: string;
  readonly pos: string;
  readonly fields: Readonly<Record<string, ItemValue>>;
}

function toView(id: string, item: ItemMap): ItemView {
  const fields: Record<string, ItemValue> = {};
  for (const [key, value] of item.entries()) {
    if (!MANAGED_ITEM_KEYS.has(key)) {
      fields[key] = value;
    }
  }
  return { id, pos: String(item.get(ItemKey.Pos) ?? ''), fields };
}

/** pos 순, 같은 pos(같은 자리 동시 삽입)는 id 순(S-5) */
export function compareItems(a: ItemView, b: ItemView): number {
  if (a.pos !== b.pos) {
    return a.pos < b.pos ? -1 : 1;
  }
  if (a.id === b.id) {
    return 0;
  }
  return a.id < b.id ? -1 : 1;
}

export function selectSchemaVersion(doc: Y.Doc): number | undefined {
  const value = metaOf(doc).get(SCHEMA_VERSION_KEY);
  return typeof value === 'number' ? value : undefined;
}

/** 삭제되지 않은 항목을 순서대로 */
export function selectItems(doc: Y.Doc): ItemView[] {
  const views: ItemView[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (item.get(ItemKey.Deleted) !== true) {
      views.push(toView(id, item));
    }
  }
  return views.sort(compareItems);
}

export function selectItem(doc: Y.Doc, id: string): ItemView | undefined {
  const item = itemsOf(doc).get(id);
  if (!item || item.get(ItemKey.Deleted) === true) {
    return undefined;
  }
  return toView(id, item);
}

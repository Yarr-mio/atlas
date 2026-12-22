import type * as Y from 'yjs';
import { qaTcTypeOf, QaTcItemType } from './qa-tc-structure.ts';
import { ItemKey, itemsOf } from './structure.ts';

export function restoreQaTcItem(
  doc: Y.Doc,
  itemId: string,
  origin?: unknown,
): boolean {
  const item = itemsOf(doc).get(itemId);
  if (!item || item.get(ItemKey.Deleted) !== true) {
    return false;
  }
  const type = qaTcTypeOf(item);
  if (!Object.values(QaTcItemType).includes(type as never)) {
    return false;
  }
  doc.transact(() => item.delete(ItemKey.Deleted), origin);
  return true;
}

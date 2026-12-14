import { generateKeyBetween } from 'fractional-indexing';
import type { PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { liveOfType } from './policy-item.ts';
import { childrenOf, PolicyKey } from './policy-structure.ts';
import { ItemKey } from './structure.ts';

export interface MoveTarget {
  readonly id: string;
  readonly type: PolicyItemType;
  /** 옮긴 뒤 표 안 자리(0부터) */
  readonly index: number;
}

const sortKey = (pos: unknown): string => (typeof pos === 'string' ? pos : '');

interface Sibling {
  readonly id: string;
  readonly pos: string;
}

const bySortKey = (a: Sibling, b: Sibling): number =>
  a.pos === b.pos ? (a.id < b.id ? -1 : 1) : a.pos < b.pos ? -1 : 1;

/** 형제들 사이 index 자리의 pos. 같은 pos가 겹친 드문 경우는 앞 형제 바로 뒤로 */
function posAt(others: readonly Sibling[], index: number): string {
  const at = Math.max(0, Math.min(index, others.length));
  const before = others[at - 1]?.pos ?? null;
  const after = others[at]?.pos ?? null;
  return before !== null && after !== null && before >= after
    ? generateKeyBetween(before, null)
    : generateKeyBetween(before, after);
}

/**
 * 표 안 같은 종류(행 · 열) 사이에서 항목을 index 자리로 옮긴다. pos만 바꾼다(S-5).
 * 다른 표의 항목과 pos가 섞여도 표 안 상대 순서만 본다. 없는 항목이면 false
 */
export function moveWithinTable(
  doc: Y.Doc,
  { id, type, index }: MoveTarget,
  origin?: unknown,
): boolean {
  const tableId = liveOfType(doc, id, type)?.get(PolicyKey.Table);
  if (typeof tableId !== 'string') {
    return false;
  }
  const entries = childrenOf(doc, tableId, type)
    .map(({ id: key, item }) => ({
      id: key,
      item,
      pos: sortKey(item.get(ItemKey.Pos)),
    }))
    .sort(bySortKey);
  const self = entries.find((entry) => entry.id === id);
  if (!self) {
    return false;
  }
  const next = posAt(
    entries.filter((entry) => entry.id !== id),
    index,
  );
  doc.transact(() => self.item.set(ItemKey.Pos, next), origin);
  return true;
}

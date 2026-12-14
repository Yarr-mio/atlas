import type { PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { liveItem } from './commands.ts';
import { typeOf } from './policy-structure.ts';
import type { ItemMap } from './structure.ts';

/** 살아 있고 종류가 맞는 정책 항목 */
export function liveOfType(
  doc: Y.Doc,
  id: string,
  type: PolicyItemType,
): ItemMap | undefined {
  const item = liveItem(doc, id);
  return item && typeOf(item) === type ? item : undefined;
}

/** 행 높이 · 열 너비처럼 양수 크기 칸 하나를 쓴다. 없는 항목이면 false */
export interface SizeTarget {
  readonly id: string;
  readonly type: PolicyItemType;
  readonly key: string;
}

export function setSize(
  doc: Y.Doc,
  { id, type, key }: SizeTarget,
  value: number,
  origin?: unknown,
): boolean {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${key} 값은 양수여야 한다`);
  }
  const item = liveOfType(doc, id, type);
  if (!item) {
    return false;
  }
  doc.transact(() => item.set(key, value), origin);
  return true;
}

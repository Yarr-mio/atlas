import { generateKeyBetween } from 'fractional-indexing';
import type * as Y from 'yjs';
import { itemsOf, ItemKey } from './structure.ts';

// 리뷰(2026-12-17): IA · 화면 트리 명령이 각자 두던 keyBetween · posOf(본문 같음)와 정책 순서의 같은 pos 처리(keyAfter)를 한곳에 모았다

/** 두 pos 사이 키. 같은 pos(동시 삽입)면 아래쪽 경계를 비운다 */
export function keyBetween(lower: string | null, upper: string | null): string {
  return lower !== null && upper !== null && lower >= upper
    ? generateKeyBetween(null, upper)
    : generateKeyBetween(lower, upper);
}

/** before 바로 뒤 키. 같은 pos(동시 삽입)가 겹쳤으면 그 묶음 바로 뒤로 */
export function keyAfter(before: string | null, next: string | null): string {
  return before !== null && next !== null && before >= next
    ? generateKeyBetween(before, null)
    : generateKeyBetween(before, next);
}

/** 항목의 pos. 항목이 없거나 pos가 비었으면 null */
export function itemPos(doc: Y.Doc, id: string | undefined): string | null {
  if (id === undefined) {
    return null;
  }
  return String(itemsOf(doc).get(id)?.get(ItemKey.Pos) ?? '') || null;
}

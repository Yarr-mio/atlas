import type * as Y from 'yjs';
import { isLive, itemsOf } from './structure.ts';

/** 가리키는 항목이 없으면 함께 숨는 칸: 딸린 항목의 부모, 관계선 · 화살표의 두 끝 */
const HOLDING_CELLS = ['parent', 'from', 'to'] as const;

/** 이 항목이 없어지면 함께 숨는 살아 있는 항목(컬럼 · 매개변수 · 응답 · 필드 · 관계선 · 화살표)의 id */
export function fixedDocDependents(doc: Y.Doc, id: string): string[] {
  return [...itemsOf(doc).entries()].flatMap(([dependent, item]) =>
    isLive(item) && HOLDING_CELLS.some((cell) => item.get(cell) === id)
      ? [dependent]
      : [],
  );
}

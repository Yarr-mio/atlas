import { SetCellPrefix } from '@polaris/schema';
import type * as Y from 'yjs';
import { isLive, type ItemMap, itemsOf } from './structure.ts';

/**
 * 다른 항목의 id를 담는 칸. 앞의 셋(부모 · 관계선의 두 끝)은 대상이 없으면 항목째 숨고,
 * 뒤의 셋(공용 스키마를 고른 요청 · 응답 · 필드)은 고른 값이 빈다
 */
const HOLDING_CELLS = [
  'parent',
  'from',
  'to',
  'requestSchema',
  'schema',
  'ref',
] as const;

/** 항목이 붙들고 있는 다른 항목들의 id. 엔드포인트가 고른 에러 코드까지 */
function heldBy(item: ItemMap): string[] {
  const cells = HOLDING_CELLS.flatMap((cell) => {
    const id = item.get(cell);
    return typeof id === 'string' ? [id] : [];
  });
  const errorCodes = [...item.keys()]
    .filter(
      (key) => key.startsWith(SetCellPrefix.Error) && item.get(key) === true,
    )
    .map((key) => key.slice(SetCellPrefix.Error.length));
  return [...cells, ...errorCodes];
}

/**
 * 항목 id → 그 항목이 없어지면 함께 숨거나 값이 비는 살아 있는 항목의 id
 * (컬럼 · 매개변수 · 응답 · 필드 · 관계선 · 화살표, 공용 스키마 · 에러 코드를 고른 항목)
 */
export function fixedDocDependents(
  doc: Y.Doc,
): ReadonlyMap<string, readonly string[]> {
  const dependents = new Map<string, string[]>();
  for (const [id, item] of itemsOf(doc).entries()) {
    for (const held of isLive(item) ? heldBy(item) : []) {
      const ids = dependents.get(held) ?? [];
      ids.push(id);
      dependents.set(held, ids);
    }
  }
  return dependents;
}

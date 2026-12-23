import type { FixedDocItemKind } from '@polaris/schema';

/** 고정 문서의 anchor 항목 하나(CM-4). 투영 · 이력 · 위키링크 · 겹침 판정이 같은 것을 본다 */
export interface FixedAnchor {
  readonly itemKey: string;
  readonly kind: FixedDocItemKind;
  /** 위키링크 `[[문서#이름]]`의 이름 */
  readonly name: string;
  readonly deleted: boolean;
  /** 이력에 이름이 나오는 칸 → 값(CM-6). 순서 · 카드 위치는 없다 */
  readonly cells: Readonly<Record<string, unknown>>;
  /** content_hash 입력: 계약에 드는 칸만 */
  readonly contract: Readonly<Record<string, unknown>>;
  /** 이 값이 같으면 겹친 항목. 없으면 name */
  readonly uniqueName?: string;
  /** 담고 있는 anchor(컬럼 → 테이블). 테이블째 추가 · 삭제하면 이력은 테이블 한 줄만 남긴다 */
  readonly within?: string;
}

/** 계약이 아닌 칸을 뺀다 */
export function omitCells(
  cells: Readonly<Record<string, unknown>>,
  keys: readonly string[],
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(cells).filter(([key]) => !keys.includes(key)),
  );
}

/** id → 나머지 칸. 순서만 바뀌면 같은 값이 된다 */
export function byId<T extends { readonly id: string }>(
  items: readonly T[],
): Record<string, Omit<T, 'id'>> {
  return Object.fromEntries(items.map(({ id, ...rest }) => [id, rest]));
}

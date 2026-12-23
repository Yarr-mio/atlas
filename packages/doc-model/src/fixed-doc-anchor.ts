import type { FixedDocItemKind } from '@polaris/schema';

/** 해시 입력 글 → 짧은 해시. 저장하는 쪽(API)이 content_hash와 같은 함수를 준다 */
export type ContractDigest = (content: string) => string;

/** 고정 문서의 anchor 항목 하나(CM-4). 투영 · 이력 · 위키링크 · 겹침 판정이 같은 것을 본다 */
export interface FixedAnchor {
  readonly itemKey: string;
  readonly kind: FixedDocItemKind;
  /** 위키링크 `[[문서#이름]]`의 이름 */
  readonly name: string;
  readonly deleted: boolean;
  /** 이력에 이름이 나오는 칸 → 값(CM-6). 순서 · 카드 위치는 없다 */
  readonly cells: Readonly<Record<string, unknown>>;
  /**
   * content_hash 입력(contractCells): 계약에 드는 칸만, 기본값은 빼고. 투영만 쓰므로 부를 때 만든다.
   * 다른 항목의 계약까지 담을 때는 digest로 줄여 담는다
   */
  readonly contract: (
    digest: ContractDigest,
  ) => Readonly<Record<string, unknown>>;
  /** 이 값이 같으면 겹친 항목. 없으면 name */
  readonly uniqueName?: string;
  /** 담고 있는 anchor(컬럼 → 테이블). 테이블째 추가 · 삭제하면 이력은 테이블 한 줄만 남긴다 */
  readonly within?: string;
}

/** 칸마다의 Zod 모양(@polaris/schema *Cells.shape). 기본값을 읽는다 */
type CellShapes = Readonly<
  Record<
    string,
    { safeParse(value: unknown): { success: boolean; data?: unknown } }
  >
>;

function isEmptyCollection(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.keys(value).length === 0
  );
}

/**
 * content_hash에 넣을 칸: 계약이 아닌 칸(except)과 기본값 그대로인 칸 · 빈 모음을 뺀다.
 * 그래서 나중에 기본값이 있는 칸을 더해도 그대로인 항목의 해시는 바뀌지 않는다(거짓 "바뀜" 방지)
 */
export function contractCells(
  { shape }: { readonly shape: CellShapes },
  cells: object,
  except: readonly string[] = [],
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(cells).filter(([key, value]: [string, unknown]) => {
      const initial = shape[key]?.safeParse(undefined);
      const isDefault = initial?.success === true && initial.data === value;
      return !except.includes(key) && !isDefault && !isEmptyCollection(value);
    }),
  );
}

/** id → 나머지 칸. 순서만 바뀌면 같은 값이 된다 */
export function byId<T extends { readonly id: string }>(
  items: readonly T[],
): Record<string, Omit<T, 'id'>> {
  return Object.fromEntries(items.map(({ id, ...rest }) => [id, rest]));
}

/** 딸린 항목들의 해시 입력(id → 계약 칸) */
export function contractById<T extends { readonly id: string }>(
  schema: { readonly shape: CellShapes },
  items: readonly T[],
  except: readonly string[] = [],
): Record<string, object> {
  return Object.fromEntries(
    items.map(({ id, ...rest }) => [id, contractCells(schema, rest, except)]),
  );
}

import type { DocItem, SetCellPrefix } from '@polaris/schema';
import type * as Y from 'yjs';
import { byPos, itemsOf } from './structure.ts';

/** 문서 JSON의 항목들. 편집기(Y.Doc)와 서버(저장된 JSON)가 같은 읽기 함수를 쓴다 */
export type FixedDocItems = Readonly<Record<string, DocItem>>;

/** 항목 칸을 읽는 Zod 모양(@polaris/schema의 *Cells) */
export interface CellsSchema<Cells> {
  safeParse(value: unknown):
    | { success: true; data: Cells }
    | {
        success: false;
        error: { issues: readonly { path: readonly PropertyKey[] }[] };
      };
}

/** 읽은 항목 하나. deleted면 지웠지만 이름을 남겨 두는 항목(anchor 투영) */
export interface FixedItem<Cells> {
  readonly id: string;
  readonly pos: string;
  readonly deleted: boolean;
  readonly cells: Cells;
  readonly raw: DocItem;
}

/** 부모 항목에 딸린 칸 */
export interface ChildCells {
  readonly parent: string;
}

export function fixedDocItems(doc: Y.Doc): FixedDocItems {
  return itemsOf(doc).toJSON();
}

/** 그 종류의 항목을 순서대로. 모양이 어긋난 항목은 건너뛴다(저장 검증이 따로 알린다) */
export function itemsOfType<Cells>(
  items: FixedDocItems,
  type: string,
  schema: CellsSchema<Cells>,
): FixedItem<Cells>[] {
  return Object.entries(items)
    .flatMap(([id, raw]) => {
      const parsed = raw['type'] === type ? schema.safeParse(raw) : null;
      return parsed?.success
        ? [
            {
              id,
              pos: raw.pos,
              deleted: raw.deleted === true,
              cells: parsed.data,
              raw,
            },
          ]
        : [];
    })
    .sort(byPos);
}

export function live<T extends { readonly deleted: boolean }>(
  items: readonly T[],
): T[] {
  return items.filter((item) => !item.deleted);
}

/** 살아 있는 딸린 항목: 부모 id → 순서대로 */
export function childrenByParent<Cells extends ChildCells>(
  items: readonly FixedItem<Cells>[],
): Map<string, FixedItem<Cells>[]> {
  const byParent = new Map<string, FixedItem<Cells>[]>();
  for (const item of live(items)) {
    const siblings = byParent.get(item.cells.parent) ?? [];
    siblings.push(item);
    byParent.set(item.cells.parent, siblings);
  }
  return byParent;
}

/** 고르기 칸(`<머리말><값>: true`)에 고른 값들, 이름순 */
export function membersOf(raw: DocItem, prefix: SetCellPrefix): string[] {
  return Object.entries(raw)
    .filter(([key, value]) => value === true && key.startsWith(prefix))
    .map(([key]) => key.slice(prefix.length))
    .sort();
}

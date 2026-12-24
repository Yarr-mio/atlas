import {
  ColumnCells,
  ErdItemType,
  RelationCells,
  TableCells,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type FixedDocItems,
  fixedDocItems,
  type FixedItem,
  itemsOfType,
  live,
} from './fixed-doc-items.ts';

export interface ErdColumnView extends Omit<ColumnCells, 'parent'> {
  readonly id: string;
  readonly deleted: boolean;
}

/** 테이블 카드. 위치는 selectCanvasNodes로 읽는다 */
export interface ErdTableView extends TableCells {
  readonly id: string;
  readonly deleted: boolean;
  readonly columns: readonly ErdColumnView[];
}

export interface ErdRelationView extends RelationCells {
  readonly id: string;
}

export interface ErdView {
  readonly tables: readonly ErdTableView[];
  /** 두 끝 컬럼이 모두 살아 있는 관계선만 */
  readonly relations: readonly ErdRelationView[];
}

/** 테이블 id → 그 컬럼들. 넘긴 순서를 지킨다 */
function columnsByTable(
  columns: readonly FixedItem<ColumnCells>[],
): ReadonlyMap<string, FixedItem<ColumnCells>[]> {
  const byTable = new Map<string, FixedItem<ColumnCells>[]>();
  for (const column of columns) {
    const siblings = byTable.get(column.cells.parent);
    if (siblings) {
      siblings.push(column);
    } else {
      byTable.set(column.cells.parent, [column]);
    }
  }
  return byTable;
}

/** 지운 테이블 · 컬럼까지 담은 ERD(anchor 투영 · 이력 비교용). 테이블을 지우면 그 컬럼도 지운 것으로 본다 */
export function erdOf(items: FixedDocItems): ErdView {
  const columns = columnsByTable(
    itemsOfType(items, ErdItemType.enum.column, ColumnCells),
  );
  const tables = itemsOfType(items, ErdItemType.enum.table, TableCells).map(
    ({ id, deleted, cells }): ErdTableView => ({
      id,
      deleted,
      ...cells,
      columns: (columns.get(id) ?? []).map((column) => {
        const { parent: _parent, ...rest } = column.cells;
        return { id: column.id, deleted: deleted || column.deleted, ...rest };
      }),
    }),
  );
  const alive = new Set(
    tables.flatMap((table) => live(table.columns).map(({ id }) => id)),
  );
  return {
    tables,
    relations: live(
      itemsOfType(items, ErdItemType.enum.relation, RelationCells),
    )
      .filter(({ cells }) => alive.has(cells.from) && alive.has(cells.to))
      .map(({ id, cells }) => ({ id, ...cells })),
  };
}

/** 편집 화면이 읽는 ERD(살아 있는 항목만, 순서대로) */
export function selectErd(doc: Y.Doc): ErdView {
  const { tables, relations } = erdOf(fixedDocItems(doc));
  return {
    tables: live(tables).map((table) => ({
      ...table,
      columns: live(table.columns),
    })),
    relations,
  };
}

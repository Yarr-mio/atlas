import { FixedDocItemKind } from '@polaris/schema';
import {
  type ErdColumnView,
  erdOf,
  type ErdRelationView,
  type ErdTableView,
} from './erd-view.ts';
import { byId, type FixedAnchor, omitCells } from './fixed-doc-anchor.ts';
import { type FixedDocItems, live } from './fixed-doc-items.ts';

const COLUMN_SEPARATOR = '.';
/** 카드 색은 계약이 아니다 */
const NOT_CONTRACT = ['color'];

/** 위키링크 `[[ERD#saved_posting.user_id]]`의 이름 */
export function erdColumnName(table: string, column: string): string {
  return `${table}${COLUMN_SEPARATOR}${column}`;
}

function columnCells(
  { id, deleted: _deleted, ...cells }: ErdColumnView,
  relations: readonly ErdRelationView[],
) {
  return {
    ...cells,
    relations: byId(
      relations
        .filter(({ from }) => from === id)
        .map(({ from: _from, ...relation }) => relation),
    ),
  };
}

function tableAnchors(
  { id, deleted, columns, ...cells }: ErdTableView,
  relations: readonly ErdRelationView[],
): FixedAnchor[] {
  const contract = {
    ...omitCells(cells, NOT_CONTRACT),
    columns: Object.fromEntries(
      live(columns).map((column) => [
        column.id,
        columnCells(column, relations),
      ]),
    ),
  };
  return [
    {
      itemKey: id,
      kind: FixedDocItemKind.enum.erd_table,
      name: cells.name,
      deleted,
      cells,
      contract,
    },
    ...columns.map((column): FixedAnchor => {
      const own = columnCells(column, relations);
      return {
        itemKey: column.id,
        kind: FixedDocItemKind.enum.erd_column,
        name: erdColumnName(cells.name, column.name),
        deleted: column.deleted,
        cells: own,
        contract: own,
        uniqueName: erdColumnName(id, column.name),
        within: id,
      };
    }),
  ];
}

/** 테이블 · 컬럼. 관계선은 출발 컬럼의 칸이다 */
export function erdAnchors(items: FixedDocItems): FixedAnchor[] {
  const { tables, relations } = erdOf(items);
  return tables.flatMap((table) => tableAnchors(table, relations));
}

import {
  ColumnCells,
  FixedDocItemKind,
  RelationCells,
  TableCells,
} from '@polaris/schema';
import {
  type ErdColumnView,
  erdOf,
  type ErdRelationView,
  type ErdTableView,
} from './erd-view.ts';
import {
  byId,
  contractById,
  contractCells,
  type FixedAnchor,
} from './fixed-doc-anchor.ts';
import { type FixedDocItems, live } from './fixed-doc-items.ts';

const COLUMN_SEPARATOR = '.';
/** 카드 색 · 설명 글은 계약이 아니다. 바뀌어도 "연결된 테이블이 바뀜"을 띄우지 않는다 */
const TABLE_NOT_CONTRACT = ['color', 'comment'];
const COLUMN_NOT_CONTRACT = ['comment'];

/** 위키링크 `[[ERD#saved_posting.user_id]]`의 이름 */
export function erdColumnName(table: string, column: string): string {
  return `${table}${COLUMN_SEPARATOR}${column}`;
}

const relationsFrom = (id: string, relations: readonly ErdRelationView[]) =>
  relations
    .filter(({ from }) => from === id)
    .map(({ from: _from, ...relation }) => relation);

function columnContract(
  { id, deleted: _deleted, ...cells }: ErdColumnView,
  relations: readonly ErdRelationView[],
) {
  return contractCells(
    ColumnCells,
    {
      ...cells,
      relations: contractById(RelationCells, relationsFrom(id, relations)),
    },
    COLUMN_NOT_CONTRACT,
  );
}

function tableAnchors(
  { id, deleted, columns, ...cells }: ErdTableView,
  relations: readonly ErdRelationView[],
): FixedAnchor[] {
  const contract = contractCells(
    TableCells,
    {
      ...cells,
      columns: Object.fromEntries(
        live(columns).map((column) => [
          column.id,
          columnContract(column, relations),
        ]),
      ),
    },
    TABLE_NOT_CONTRACT,
  );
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
      const { id: columnId, deleted: columnDeleted, ...own } = column;
      return {
        itemKey: columnId,
        kind: FixedDocItemKind.enum.erd_column,
        name: erdColumnName(cells.name, column.name),
        deleted: columnDeleted,
        cells: {
          ...own,
          relations: byId(relationsFrom(columnId, relations)),
        },
        contract: columnContract(column, relations),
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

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
/** 카드 색은 계약이 아니다 */
const NOT_CONTRACT = ['color'];

/** 위키링크 `[[ERD#saved_posting.user_id]]`의 이름 */
export function erdColumnName(table: string, column: string): string {
  return `${table}${COLUMN_SEPARATOR}${column}`;
}

type OutgoingRelation = Omit<ErdRelationView, 'from'>;
/** 출발 컬럼 id → 관계선 */
type RelationsFrom = ReadonlyMap<string, readonly OutgoingRelation[]>;

/** 컬럼마다 관계선 전부를 훑지 않게 출발 컬럼으로 한 번 묶는다 */
function groupByFrom(relations: readonly ErdRelationView[]): RelationsFrom {
  const byFrom = new Map<string, OutgoingRelation[]>();
  for (const { from, ...relation } of relations) {
    const group = byFrom.get(from);
    if (group) {
      group.push(relation);
    } else {
      byFrom.set(from, [relation]);
    }
  }
  return byFrom;
}

function columnContract(
  { id, deleted: _deleted, ...cells }: ErdColumnView,
  relations: RelationsFrom,
) {
  return contractCells(ColumnCells, {
    ...cells,
    relations: contractById(RelationCells, relations.get(id) ?? []),
  });
}

function tableAnchors(
  { id, deleted, columns, ...cells }: ErdTableView,
  relations: RelationsFrom,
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
    NOT_CONTRACT,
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
          relations: byId(relations.get(columnId) ?? []),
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
  const byFrom = groupByFrom(relations);
  return tables.flatMap((table) => tableAnchors(table, byFrom));
}

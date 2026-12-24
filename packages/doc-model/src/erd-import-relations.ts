import {
  ErdCardinality,
  ErdItemType,
  type RelationCells,
} from '@polaris/schema';
import { erdColumnName } from './erd-anchors.ts';
import {
  added,
  type ErdImportChange,
  type ErdImportTarget,
  updated,
} from './erd-import-changes.ts';
import type { ErdImportRelation } from './erd-import-plan.ts';
import type { ErdView } from './erd-view.ts';
import type { ItemFields } from './structure.ts';

const { relation: RELATION } = ErdItemType.enum;
const RELATION_ARROW = ' → ';

/** 컬럼 이름(`테이블.컬럼`) → 반영한 뒤의 컬럼 id */
export type ColumnIds = ReadonlyMap<string, string>;

type ErdRelationEnds = Pick<RelationCells, 'from' | 'to'>;

const pairKey = (a: string, b: string) => [a, b].sort().join();

interface RelationDraft {
  readonly cells: RelationCells;
  readonly name: string;
}

function draftOf(
  relation: ErdImportRelation,
  columnIds: ColumnIds,
): RelationDraft[] {
  const fromName = erdColumnName(relation.from.table, relation.from.column);
  const toName = erdColumnName(relation.to.table, relation.to.column);
  const from = columnIds.get(fromName);
  const to = columnIds.get(toName);
  const { cardinality, onDelete } = relation;
  return from === undefined || to === undefined
    ? []
    : [
        {
          cells: { from, to, cardinality, onDelete },
          name: `${fromName}${RELATION_ARROW}${toName}`,
        },
      ];
}

/** N:M은 방향이 뜻이 없어 지금 방향을 그대로 둔다. 나머지는 to가 외래키다 */
const patchOf = ({ from, to, ...rest }: RelationCells): ItemFields =>
  rest.cardinality === ErdCardinality.enum.many_to_many
    ? rest
    : { from, to, ...rest };

export interface RelationPlan {
  readonly changes: readonly ErdImportChange[];
  /** 파일에 없는 관계선 */
  readonly missing: readonly (ErdImportTarget & ErdRelationEnds)[];
}

/** 파일의 관계선을 두 끝 컬럼으로 지금 것과 맞춘다 */
export function planRelations(
  { tables, relations }: ErdView,
  source: readonly ErdImportRelation[],
  columnIds: ColumnIds,
): RelationPlan {
  const current = new Map(
    relations.toReversed().map((each) => [pairKey(each.from, each.to), each]),
  );
  const matched = new Set<string>();
  const changes = source
    .flatMap((relation) => draftOf(relation, columnIds))
    .flatMap(({ cells, name }) => {
      const same = current.get(pairKey(cells.from, cells.to));
      if (!same) {
        const id = crypto.randomUUID();
        return [added({ type: RELATION, id, name }, { ...cells })];
      }
      matched.add(same.id);
      const target = { type: RELATION, id: same.id, name };
      return updated(target, same, patchOf(cells));
    });
  const names = new Map(
    tables.flatMap((table) =>
      table.columns.map(
        ({ id, name }) => [id, erdColumnName(table.name, name)] as const,
      ),
    ),
  );
  const missing = relations
    .filter(({ id }) => !matched.has(id))
    .map(({ id, from, to }) => {
      const name = `${names.get(from) ?? ''}${RELATION_ARROW}${names.get(to) ?? ''}`;
      return { type: RELATION, id, name, from, to };
    });
  return { changes, missing };
}

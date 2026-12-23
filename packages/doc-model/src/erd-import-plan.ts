import {
  type ColumnCells,
  ErdCardinality,
  ErdItemType,
  type RelationCells,
  type TableCells,
} from '@polaris/schema';
import { erdColumnName } from './erd-anchors.ts';
import type { ErdColumnView, ErdTableView, ErdView } from './erd-view.ts';
import type { ItemFields } from './structure.ts';

export type ErdImportColumn = Omit<ColumnCells, 'parent'>;

export interface ErdImportTable extends Pick<TableCells, 'name' | 'comment'> {
  readonly columns: readonly ErdImportColumn[];
}

/** 관계선 끝: 테이블 · 컬럼 이름 */
export interface ErdImportEnd {
  readonly table: string;
  readonly column: string;
}

export interface ErdImportRelation extends Pick<
  RelationCells,
  'cardinality' | 'onDelete'
> {
  readonly from: ErdImportEnd;
  readonly to: ErdImportEnd;
}

/** 파일에서 읽은 ERD. 테이블 이름과 한 테이블 안의 컬럼 이름은 겹치지 않아야 한다 */
export interface ErdImportSource {
  readonly tables: readonly ErdImportTable[];
  readonly relations: readonly ErdImportRelation[];
  /** 읽지 못한 곳이 있다. 파일에 없는 것인지 못 읽은 것인지 몰라 아무것도 지우지 않는다 */
  readonly partial: boolean;
}

export const ErdImportChangeKind = {
  Added: 'added',
  Updated: 'updated',
  Deleted: 'deleted',
} as const;
export type ErdImportChangeKind =
  (typeof ErdImportChangeKind)[keyof typeof ErdImportChangeKind];

/** 컬럼 순서가 바뀐 테이블의 바뀐 칸 이름 */
export const ERD_ORDER_FIELD = 'order';

/** 반영하면 생기는 변경 하나 */
export interface ErdImportChange {
  readonly kind: ErdImportChangeKind;
  readonly type: ErdItemType;
  readonly id: string;
  /** `saved_posting` · `saved_posting.user_id` · `user.id → saved_posting.user_id` */
  readonly name: string;
  /** 추가: 모든 칸, 변경: 바뀐 칸만, 삭제: 빈 것 */
  readonly cells: ItemFields;
  /** 바뀐 칸 이름(변경만) */
  readonly fields: readonly string[];
}

export interface ErdImportPlan {
  readonly changes: readonly ErdImportChange[];
  /** 순서를 다시 매길 컬럼들. 테이블마다 한 묶음 */
  readonly orders: readonly (readonly string[])[];
}

const { Added, Updated, Deleted } = ErdImportChangeKind;
const { table: TABLE, column: COLUMN, relation: RELATION } = ErdItemType.enum;
const RELATION_ARROW = ' → ';

type Target = Pick<ErdImportChange, 'type' | 'id' | 'name'>;

const added = (target: Target, cells: ItemFields): ErdImportChange => ({
  ...target,
  kind: Added,
  cells,
  fields: [],
});

const deleted = (target: Target): ErdImportChange => ({
  ...target,
  kind: Deleted,
  cells: {},
  fields: [],
});

/** 달라진 칸만 담은 변경. 같으면 없다 */
function updated(
  target: Target,
  before: object,
  after: ItemFields,
  extra: readonly string[] = [],
): ErdImportChange[] {
  const current = before as ItemFields;
  const cells = Object.fromEntries(
    Object.entries(after).filter(([key, value]) => current[key] !== value),
  );
  const fields = [...Object.keys(cells), ...extra];
  return fields.length === 0
    ? []
    : [{ ...target, kind: Updated, cells, fields }];
}

/** 컬럼 이름(`테이블.컬럼`) → 반영한 뒤의 컬럼 id */
type ColumnIds = Map<string, string>;

interface TablePlan extends ErdImportPlan {
  readonly columnIds: ColumnIds;
}

const byName = <T extends { readonly name: string }>(items: readonly T[]) =>
  new Map(items.toReversed().map((item) => [item.name, item]));

/** 새 컬럼을 맨 뒤에 붙이면 파일 순서가 되는지. 아니면 순서를 다시 매긴다 */
function keepsOrder(
  before: readonly ErdColumnView[],
  after: readonly string[],
): boolean {
  const kept = new Set(after);
  const appended = before.map(({ id }) => id).filter((id) => kept.has(id));
  return appended.every((id, index) => after[index] === id);
}

function planColumns(
  tableId: string,
  source: ErdImportTable,
  before: readonly ErdColumnView[],
  partial: boolean,
) {
  const current = byName(before);
  const matched = new Set<string>();
  const ids: string[] = [];
  const changes = source.columns.flatMap((cells) => {
    const same = current.get(cells.name);
    const id = same?.id ?? crypto.randomUUID();
    const name = erdColumnName(source.name, cells.name);
    const target = { type: COLUMN, id, name };
    ids.push(id);
    matched.add(id);
    return same
      ? updated(target, same, { ...cells })
      : [added(target, { parent: tableId, ...cells })];
  });
  const missing = before.filter(({ id }) => !matched.has(id));
  const gone = partial
    ? []
    : missing.map(({ id, name }) =>
        deleted({ type: COLUMN, id, name: erdColumnName(source.name, name) }),
      );
  const order = partial ? [...ids, ...missing.map(({ id }) => id)] : ids;
  return {
    ids,
    changes: [...changes, ...gone],
    order: keepsOrder(before, order) ? null : order,
  };
}

function planTable(
  source: ErdImportTable,
  same: ErdTableView | undefined,
  partial: boolean,
): TablePlan {
  const id = same?.id ?? crypto.randomUUID();
  const { name, comment } = source;
  const target = { type: TABLE, id, name };
  const columns = planColumns(id, source, same?.columns ?? [], partial);
  const own = same
    ? updated(target, same, { comment }, columns.order ? [ERD_ORDER_FIELD] : [])
    : [added(target, { name, comment, color: null })];
  return {
    changes: [...own, ...columns.changes],
    orders: columns.order ? [columns.order] : [],
    columnIds: new Map(
      source.columns.map((column, index) => [
        erdColumnName(name, column.name),
        columns.ids[index] ?? '',
      ]),
    ),
  };
}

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

/** 1:N만 방향이 뜻을 갖는다. 나머지는 지금 방향을 그대로 둔다 */
const patchOf = ({ from, to, ...rest }: RelationCells): ItemFields =>
  rest.cardinality === ErdCardinality.enum.one_to_many
    ? { from, to, ...rest }
    : rest;

function planRelations(
  { tables, relations }: ErdView,
  source: ErdImportSource,
  columnIds: ColumnIds,
): ErdImportChange[] {
  const current = new Map(
    relations.toReversed().map((each) => [pairKey(each.from, each.to), each]),
  );
  const matched = new Set<string>();
  const changes = source.relations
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
  const gone = source.partial
    ? []
    : relations
        .filter(({ id }) => !matched.has(id))
        .map(({ id, from, to }) => {
          const name = `${names.get(from) ?? ''}${RELATION_ARROW}${names.get(to) ?? ''}`;
          return deleted({ type: RELATION, id, name });
        });
  return [...changes, ...gone];
}

/**
 * 가져온 파일로 ERD를 바꾸면 생기는 변경(CM-9). 테이블은 이름, 컬럼은 테이블 안 이름, 관계선은 두 끝으로 맞춰
 * id를 지킨다. 파일에 없는 것은 지운다(partial이면 지우지 않는다)
 */
export function planErdImport(
  erd: ErdView,
  source: ErdImportSource,
): ErdImportPlan {
  const current = byName(erd.tables);
  const plans = source.tables.map((table) =>
    planTable(table, current.get(table.name), source.partial),
  );
  const kept = new Set(
    source.tables.flatMap(({ name }) => current.get(name)?.id ?? []),
  );
  const gone = source.partial
    ? []
    : erd.tables
        .filter(({ id }) => !kept.has(id))
        .map(({ id, name }) => deleted({ type: TABLE, id, name }));
  const columnIds: ColumnIds = new Map(
    plans.flatMap((plan) => [...plan.columnIds]),
  );
  return {
    changes: [
      ...plans.flatMap(({ changes }) => changes),
      ...gone,
      ...planRelations(erd, source, columnIds),
    ],
    orders: plans.flatMap(({ orders }) => orders),
  };
}

import {
  type ColumnCells,
  ErdItemType,
  type RelationCells,
  type TableCells,
} from '@polaris/schema';
import { erdColumnName } from './erd-anchors.ts';
import {
  added,
  deleted,
  ERD_ORDER_FIELD,
  type ErdImportChange,
  ErdImportChangeKind,
  type ErdImportTarget,
  updated,
} from './erd-import-changes.ts';
import { changedSince, withOwners } from './erd-import-guard.ts';
import {
  type ColumnIds,
  planRelations,
  type RelationPlan,
} from './erd-import-relations.ts';
import type { ErdColumnView, ErdTableView, ErdView } from './erd-view.ts';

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

export interface ErdImportPlan {
  readonly changes: readonly ErdImportChange[];
  /** 순서를 다시 매길 컬럼들. 테이블마다 한 묶음 */
  readonly orders: readonly (readonly string[])[];
  /** 파일에 없지만 미리보기를 연 뒤에 생기거나 바뀌어 지우지 않는 항목의 이름 */
  readonly kept: readonly string[];
  /** 미리보기를 연 뒤에 생기거나 바뀌었는데 파일의 값으로 바꿀 항목의 이름 */
  readonly overwritten: readonly string[];
}

const { Updated, Deleted } = ErdImportChangeKind;
const { table: TABLE, column: COLUMN } = ErdItemType.enum;

interface TablePlan extends Pick<ErdImportPlan, 'changes' | 'orders'> {
  readonly kept: readonly ErdImportTarget[];
  readonly columnIds: ColumnIds;
}

/** 파일에 없어도 지우지 않을 항목인지 */
type Keeps = (id: string) => boolean;

/** 파일에 없는 항목을 지울 것과 남길 것으로 나눈다 */
const settle = <T extends ErdImportTarget>(
  missing: readonly T[],
  keeps: Keeps,
) => ({
  gone: missing
    .filter(({ id }) => !keeps(id))
    .map(({ type, id, name }) => deleted({ type, id, name })),
  kept: missing.filter(({ id }) => keeps(id)),
});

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
  keeps: Keeps,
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
  const missing = before
    .filter(({ id }) => !matched.has(id))
    .map(({ id, name }) => ({
      type: COLUMN,
      id,
      name: erdColumnName(source.name, name),
    }));
  const { gone, kept } = settle(missing, keeps);
  const order = [...ids, ...kept.map(({ id }) => id)];
  return {
    ids,
    changes: [...changes, ...gone],
    kept,
    order: keepsOrder(before, order) ? null : order,
  };
}

function planTable(
  source: ErdImportTable,
  same: ErdTableView | undefined,
  keeps: Keeps,
): TablePlan {
  const id = same?.id ?? crypto.randomUUID();
  const { name, comment } = source;
  const target = { type: TABLE, id, name };
  const columns = planColumns(id, source, same?.columns ?? [], keeps);
  const own = same
    ? updated(target, same, { comment }, columns.order ? [ERD_ORDER_FIELD] : [])
    : [added(target, { name, comment, color: null })];
  return {
    changes: [...own, ...columns.changes],
    orders: columns.order ? [columns.order] : [],
    kept: columns.kept,
    columnIds: new Map(
      source.columns.map((column, index) => [
        erdColumnName(name, column.name),
        columns.ids[index] ?? '',
      ]),
    ),
  };
}

/**
 * 파일에 없는 관계선을 나눈다. 남긴 컬럼에 이은 선은 파일이 담을 수 없었으니 함께 남기고,
 * 지울 컬럼에 이은 선은 함께 지운다
 */
function settleRelations(
  { missing }: RelationPlan,
  surviving: ReadonlySet<string>,
  inFile: ReadonlySet<string>,
  keeps: Keeps,
) {
  const kept = new Set(
    missing
      .filter(
        ({ id, from, to }) =>
          surviving.has(from) &&
          surviving.has(to) &&
          (keeps(id) || !inFile.has(from) || !inFile.has(to)),
      )
      .map(({ id }) => id),
  );
  return settle(missing, (id) => kept.has(id));
}

/** 반영한 뒤에도 남는 지금의 컬럼 */
function survivingColumns(
  { tables }: ErdView,
  gone: readonly ErdImportChange[],
): ReadonlySet<string> {
  const goneIds = new Set(gone.map(({ id }) => id));
  return new Set(
    tables
      .filter(({ id }) => !goneIds.has(id))
      .flatMap(({ columns }) => columns.map(({ id }) => id))
      .filter((id) => !goneIds.has(id)),
  );
}

/**
 * 가져온 파일로 ERD를 바꾸면 생기는 변경(CM-9). 테이블은 이름, 컬럼은 테이블 안 이름, 관계선은 두 끝으로 맞춰
 * id를 지킨다. 파일에 없는 것은 지운다(partial이면 지우지 않는다).
 * opened는 미리보기를 열었을 때의 ERD. 그 뒤에 생기거나 바뀐 것은 파일에 없어도 지우지 않는다
 */
export function planErdImport(
  erd: ErdView,
  source: ErdImportSource,
  opened: ErdView = erd,
): ErdImportPlan {
  const edited = changedSince(opened, erd);
  const guarded = withOwners(edited, erd);
  const keeps: Keeps = (id) => source.partial || guarded.has(id);
  const current = byName(erd.tables);
  const plans = source.tables.map((table) =>
    planTable(table, current.get(table.name), keeps),
  );
  const matched = new Set(
    source.tables.flatMap(({ name }) => current.get(name)?.id ?? []),
  );
  const tables = settle(
    erd.tables
      .filter(({ id }) => !matched.has(id))
      .map(({ id, name }) => ({ type: TABLE, id, name })),
    keeps,
  );
  const changes = [...plans.flatMap((plan) => plan.changes), ...tables.gone];
  const columnIds: ColumnIds = new Map(
    plans.flatMap((plan) => [...plan.columnIds]),
  );
  const found = planRelations(erd, source.relations, columnIds);
  const relations = settleRelations(
    found,
    survivingColumns(
      erd,
      changes.filter(({ kind }) => kind === Deleted),
    ),
    new Set(columnIds.values()),
    keeps,
  );
  const kept = [
    ...plans.flatMap((plan) => plan.kept),
    ...tables.kept,
    ...relations.kept,
  ];
  const all = [...changes, ...found.changes, ...relations.gone];
  return {
    changes: all,
    orders: plans.flatMap(({ orders }) => orders),
    kept: source.partial ? [] : kept.map(({ name }) => name),
    overwritten: all
      .filter(({ kind, id }) => kind === Updated && edited.has(id))
      .map(({ name }) => name),
  };
}

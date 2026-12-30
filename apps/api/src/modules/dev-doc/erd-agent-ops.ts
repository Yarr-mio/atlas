import { HttpStatus } from '@nestjs/common';
import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  type ErdRelationView,
  type ErdTableView,
  selectCanvasNodes,
  selectErd,
  updateErdColumn,
  updateErdRelation,
  updateErdTable,
} from '@polaris/doc-model';
import type { ErdEditOp } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type GridPoint,
  type GridSize,
  gridSpots,
} from '@/modules/dev-doc/fixed-doc-grid.ts';
import {
  changeItem,
  createItem,
  type FixedOpRun,
  type FixedOpsResult,
  pickItem,
  rejectEdit,
  removeItem,
  runFixedOps,
  sentCells,
} from '@/modules/dev-doc/fixed-doc-op-run.ts';

const ErdOp = {
  AddTable: 'add_table',
  UpdateTable: 'update_table',
  DeleteTable: 'delete_table',
  AddColumn: 'add_column',
  UpdateColumn: 'update_column',
  DeleteColumn: 'delete_column',
  AddRelation: 'add_relation',
  UpdateRelation: 'update_relation',
  DeleteRelation: 'delete_relation',
} as const;

type OpOf<K extends ErdEditOp['op']> = Extract<ErdEditOp, { op: K }>;
type RelationOp = OpOf<'add_relation' | 'update_relation' | 'delete_relation'>;

const TABLE = '테이블';
const COLUMN = '컬럼';
const RELATION_EXISTS =
  '두 컬럼을 잇는 관계가 이미 있습니다. update_relation으로 고치세요.';
const RELATION_REVERSED =
  '두 컬럼을 반대 방향으로 잇는 관계가 이미 있습니다. 방향을 바꾸려면 delete_relation으로 지우고 다시 만드세요.';
const RELATION_MISSING =
  '두 컬럼을 잇는 관계를 찾을 수 없습니다. foreignKey와 references의 방향을 확인하세요.';
const RELATION_TO_SELF = '관계는 서로 다른 컬럼을 이어야 합니다.';

/** 테이블 카드 크기 어림값(px). 웹 편집기의 카드와 맞춘다 */
const CARD_WIDTH = 256;
const CARD_FRAME_HEIGHT = 108;
const COLUMN_HEIGHT = 33;

const cardSize = (columnCount: number): GridSize => ({
  width: CARD_WIDTH,
  height: CARD_FRAME_HEIGHT + columnCount * COLUMN_HEIGHT,
});

/** 요청에서 새로 만드는 테이블의 자리. 연산 순서대로다 */
function newTableSpots(doc: Y.Doc, ops: readonly ErdEditOp[]): GridPoint[] {
  const places = new Map(selectCanvasNodes(doc).map((node) => [node.id, node]));
  const occupied = selectErd(doc).tables.flatMap(({ id, columns }) => {
    const place = places.get(id);
    return place
      ? [{ x: place.x, y: place.y, ...cardSize(columns.length) }]
      : [];
  });
  const sizes = ops.flatMap((op) => {
    if (op.op !== ErdOp.AddTable) {
      return [];
    }
    const later = ops.filter(
      (other) => other.op === ErdOp.AddColumn && other.table === op.name,
    );
    return [cardSize((op.columns?.length ?? 0) + later.length)];
  });
  return gridSpots(sizes, occupied);
}

const tableOf = (doc: Y.Doc, ref: string): ErdTableView =>
  pickItem(selectErd(doc).tables, TABLE, ref);

const columnIdOf = (
  doc: Y.Doc,
  target: { table: string; column: string },
): string =>
  pickItem(tableOf(doc, target.table).columns, COLUMN, target.column).id;

/** 저장된 관계선은 가리켜지는 키(from) → 외래키(to) 방향이다 */
const endsOf = (doc: Y.Doc, op: RelationOp) => ({
  from: columnIdOf(doc, op.references),
  to: columnIdOf(doc, op.foreignKey),
});

/** 같은 두 컬럼을 잇는 관계선. 화면에서 겹쳐 그렸으면 모두 */
function relationsOf(doc: Y.Doc, op: RelationOp): ErdRelationView[] {
  const { from, to } = endsOf(doc, op);
  return selectErd(doc).relations.filter(
    (relation) => relation.from === from && relation.to === to,
  );
}

function eachRelation(
  run: FixedOpRun,
  op: RelationOp,
  change: (id: string) => string,
): string {
  const ids = relationsOf(run.doc, op).map(({ id }) => change(id));
  if (!ids[0]) {
    throw rejectEdit(RELATION_MISSING);
  }
  return ids[0];
}

function addTable(
  run: FixedOpRun,
  { name, comment, columns = [] }: OpOf<'add_table'>,
  spot: GridPoint,
): string {
  const cells = { name, ...sentCells({ comment }) };
  const parent = createItem(run, addErdTable(run.doc, cells, spot));
  for (const column of columns) {
    const added = { parent, name: column.name, ...sentCells(column) };
    createItem(run, addErdColumn(run.doc, added));
  }
  return parent;
}

function addRelation(run: FixedOpRun, op: OpOf<'add_relation'>): string {
  const ends = endsOf(run.doc, op);
  if (ends.from === ends.to) {
    throw rejectEdit(RELATION_TO_SELF);
  }
  if (relationsOf(run.doc, op).length > 0) {
    throw rejectEdit(RELATION_EXISTS, HttpStatus.CONFLICT);
  }
  const reversed = selectErd(run.doc).relations.some(
    ({ from, to }) => from === ends.to && to === ends.from,
  );
  if (reversed) {
    throw rejectEdit(RELATION_REVERSED, HttpStatus.CONFLICT);
  }
  const { cardinality, onDelete } = op;
  const cells = { ...ends, ...sentCells({ cardinality, onDelete }) };
  return createItem(run, addErdRelation(run.doc, cells));
}

function applyTableOp(
  run: FixedOpRun,
  op: OpOf<'update_table' | 'delete_table'>,
): string {
  const { id } = tableOf(run.doc, op.table);
  if (op.op === ErdOp.DeleteTable) {
    return removeItem(run, id);
  }
  const patch = sentCells({ name: op.name, comment: op.comment });
  return changeItem(run, id, () => updateErdTable(run.doc, id, patch));
}

function applyColumnOp(
  run: FixedOpRun,
  op: OpOf<'add_column' | 'update_column' | 'delete_column'>,
): string {
  if (op.op === ErdOp.AddColumn) {
    const { op: _op, table, ...cells } = op;
    const parent = tableOf(run.doc, table).id;
    const added = { parent, name: op.name, ...sentCells(cells) };
    return createItem(run, addErdColumn(run.doc, added));
  }
  const id = columnIdOf(run.doc, op);
  if (op.op === ErdOp.DeleteColumn) {
    return removeItem(run, id);
  }
  const { op: _op, table: _table, column: _column, ...cells } = op;
  return changeItem(run, id, () =>
    updateErdColumn(run.doc, id, sentCells(cells)),
  );
}

function applyRelationOp(run: FixedOpRun, op: RelationOp): string {
  switch (op.op) {
    case ErdOp.AddRelation:
      return addRelation(run, op);
    case ErdOp.UpdateRelation: {
      const patch = sentCells({
        cardinality: op.cardinality,
        onDelete: op.onDelete,
      });
      return eachRelation(run, op, (id) =>
        changeItem(run, id, () => updateErdRelation(run.doc, id, patch)),
      );
    }
    case ErdOp.DeleteRelation:
      return eachRelation(run, op, (id) => removeItem(run, id));
  }
}

/** ERD의 테이블 · 컬럼 · 관계 연산을 적용하고 역연산을 돌려준다 */
export function applyErdOps(
  doc: Y.Doc,
  ops: readonly ErdEditOp[],
): FixedOpsResult {
  const spots = newTableSpots(doc, ops);
  return runFixedOps(doc, ops, (run, op) => {
    switch (op.op) {
      case ErdOp.AddTable:
        return addTable(run, op, spots.shift() ?? { x: 0, y: 0 });
      case ErdOp.UpdateTable:
      case ErdOp.DeleteTable:
        return applyTableOp(run, op);
      case ErdOp.AddColumn:
      case ErdOp.UpdateColumn:
      case ErdOp.DeleteColumn:
        return applyColumnOp(run, op);
      default:
        return applyRelationOp(run, op);
    }
  });
}

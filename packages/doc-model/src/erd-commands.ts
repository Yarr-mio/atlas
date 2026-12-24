import {
  ColumnCells,
  ErdItemType,
  RelationCells,
  TableCells,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { type CanvasRect, setCanvasRect } from './canvas.ts';
import { type FixedDocEdit, fixedItemCommands } from './fixed-doc-commands.ts';

const { table, column, relation } = ErdItemType.enum;

const tables = fixedItemCommands({
  type: table,
  cells: TableCells,
  nameOf: ({ name }) => name,
});
const columns = fixedItemCommands({
  type: column,
  cells: ColumnCells,
  parents: [table],
  nameOf: ({ name }) => name,
});
const relations = fixedItemCommands({ type: relation, cells: RelationCells });

type TableInput = Parameters<(typeof tables)['add']>[1];

/** 테이블 카드를 캔버스 자리에 만든다. 같은 이름이 있으면 거부한다. 옮기기는 setCanvasRect */
export function addErdTable(
  doc: Y.Doc,
  input: TableInput,
  rect: CanvasRect,
  origin?: unknown,
): FixedDocEdit {
  return tables.add(
    doc,
    input,
    { also: (id) => setCanvasRect(doc, id, rect) },
    origin,
  );
}
export const updateErdTable = tables.update;
/** 같은 테이블에 같은 이름의 컬럼이 있으면 거부한다. 순서는 after · moveFixedItem */
export const addErdColumn = columns.add;
export const updateErdColumn = columns.update;

export const addErdRelation = relations.add;
export const updateErdRelation = relations.update;

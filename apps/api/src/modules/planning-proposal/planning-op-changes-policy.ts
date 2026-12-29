import { readableBlocks, selectPolicyTable } from '@polaris/doc-model';
import {
  POLICY_CELL_PREFIX,
  type PolicyEditOp,
  PolicyItemType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  type FieldChange,
  filledText,
} from '@/modules/document/content-change.ts';
import {
  type OpChangeReaders,
  type PlanningOpReader,
  removedText,
} from '@/modules/planning-proposal/planning-op-reader.ts';
import { findPolicyRow } from '@/modules/planning-proposal/planning-summary-text.ts';

const T = PolicyItemType.enum;
const LIST_SEPARATOR = ', ';
const CELL_SEPARATOR = ' | ';

/** 새 행의 칸은 열 id나 열 이름으로 적는다. 화면에는 열 이름으로 보인다 */
function addedCells(
  cells: Readonly<Record<string, string>>,
  reader: PlanningOpReader,
): FieldChange[] {
  return Object.entries(cells).map(([key, value]) => ({
    label:
      reader.fieldsOf(key).type === T.policy_column ? reader.nameOf(key) : key,
    before: null,
    after: filledText(value),
  }));
}

function removedTable(doc: Y.Doc, tableId: string): FieldChange[] {
  const table = selectPolicyTable(doc, tableId);
  if (!table) {
    return [];
  }
  const { columns, rows } = table;
  return [
    removedText('표 이름', filledText(table.title)),
    removedText('열', columns.map(({ title }) => title).join(LIST_SEPARATOR)),
    ...rows
      .filter(({ cells }) => Object.keys(cells).length > 0)
      .map(({ cells }) =>
        removedText(
          '행',
          columns.map(({ id }) => cells[id] ?? '').join(CELL_SEPARATOR),
        ),
      ),
  ];
}

/** 열과 함께 보이지 않게 되는 셀: 행 이름을 붙여 적는다 */
function removedColumn(
  columnId: string,
  reader: PlanningOpReader,
): FieldChange[] {
  const tableId = reader.fieldsOf(columnId).table;
  const table =
    typeof tableId === 'string'
      ? selectPolicyTable(reader.doc, tableId)
      : undefined;
  return [
    ...reader.removed(columnId),
    ...(table?.rows ?? []).map((row) =>
      removedText(
        reader.nameOf(row.id),
        readableBlocks(row.blocks[columnId] ?? []),
      ),
    ),
  ];
}

function removedRow(doc: Y.Doc, rowId: string): FieldChange[] {
  const found = findPolicyRow(doc, rowId);
  return (found?.table.columns ?? []).map(({ id, title }) =>
    removedText(title, readableBlocks(found?.row.blocks[id] ?? [])),
  );
}

export const POLICY_OP_CHANGES: OpChangeReaders<PolicyEditOp> = {
  add_table: ({ title }, reader) => reader.added(T.policy_table, { title }),
  update_table: ({ tableId, title }, reader) =>
    reader.updated(tableId, { title }),
  delete_table: ({ tableId }, { doc }) => removedTable(doc, tableId),
  add_column: ({ title }, reader) => reader.added(T.policy_column, { title }),
  rename_column: ({ columnId, title }, reader) =>
    reader.updated(columnId, { title }),
  delete_column: ({ columnId }, reader) => removedColumn(columnId, reader),
  add_row: ({ cells = {} }, reader) => addedCells(cells, reader),
  // 셀 하나뿐이고 어느 셀인지는 대상 이름에 있어 칸 이름을 뺀다
  set_cell: ({ rowId, columnId, value }, reader) =>
    reader
      .updated(rowId, { [`${POLICY_CELL_PREFIX}${columnId}`]: value })
      .map(({ before, after }) => ({ before, after })),
  delete_row: ({ rowId }, { doc }) => removedRow(doc, rowId),
  add_relation: ({ label, fromRowId, toRowId }, reader) =>
    reader.added(T.policy_relation, {
      title: label,
      from: fromRowId,
      to: toRowId,
    }),
  delete_relation: ({ relationId }, reader) => reader.removed(relationId),
};

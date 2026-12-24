import {
  addPolicyColumn,
  addPolicyRelation,
  addPolicyRow,
  addPolicyTable,
  deletePolicyColumns,
  deletePolicyRelation,
  deletePolicyRows,
  deletePolicyTable,
  DocShare,
  renamePolicyColumn,
  selectPolicyTable,
  selectPolicyTableTitles,
  setPolicyCell,
  updatePolicyTable,
} from '@polaris/doc-model';
import { type PolicyEditOp, PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  assertFound,
  createApplyResult,
  type PlanningOpApplyResult,
  recordItemRestore,
} from '@/modules/planning-proposal/planning-ops-common.ts';

const PolicyOp = {
  AddTable: 'add_table',
  UpdateTable: 'update_table',
  DeleteTable: 'delete_table',
  AddColumn: 'add_column',
  RenameColumn: 'rename_column',
  DeleteColumn: 'delete_column',
  AddRow: 'add_row',
  SetCell: 'set_cell',
  DeleteRow: 'delete_row',
  AddRelation: 'add_relation',
  DeleteRelation: 'delete_relation',
} as const;

const DEFAULT_TABLE_STEP = 80;

function nextTablePoint(doc: Y.Doc): { x: number; y: number } {
  const count = selectPolicyTableTitles(doc).length;
  return { x: count * DEFAULT_TABLE_STEP, y: count * DEFAULT_TABLE_STEP };
}

function findCellText(doc: Y.Doc, rowId: string, columnId: string): string {
  for (const { id } of selectPolicyTableTitles(doc)) {
    const row = selectPolicyTable(doc, id)?.rows.find((r) => r.id === rowId);
    if (row) {
      return row.cells[columnId] ?? '';
    }
  }
  return '';
}

function findTableIdForColumn(doc: Y.Doc, columnId: string): string | null {
  for (const { id } of selectPolicyTableTitles(doc)) {
    if (selectPolicyTable(doc, id)?.columns.some((c) => c.id === columnId)) {
      return id;
    }
  }
  return null;
}

function applyNewRowCells(
  doc: Y.Doc,
  tableId: string,
  rowId: string,
  cells: Readonly<Record<string, string>>,
): void {
  const table = selectPolicyTable(doc, tableId);
  assertFound(table, `정책 표를 찾을 수 없습니다(${tableId}).`);
  for (const [key, value] of Object.entries(cells)) {
    const foundCol: { id: string; title: string } | undefined =
      table.columns.find((c) => c.id === key || c.title === key);
    assertFound(foundCol, `정책 열을 찾을 수 없습니다(${key}).`);
    assertFound(
      setPolicyCell(doc, { rowId, columnId: foundCol.id }, value),
      `정책 셀을 쓸 수 없습니다(${key}).`,
    );
  }
}

function recordTableChildren(
  doc: Y.Doc,
  tableId: string,
  out: PlanningOpApplyResult,
): void {
  const items = doc.getMap<Y.Map<unknown>>(DocShare.Items);
  for (const [id, item] of items.entries()) {
    if (item.get('deleted') !== true && item.get('table') === tableId) {
      recordItemRestore(doc, id, out.inverseOps);
    }
  }
  recordItemRestore(doc, tableId, out.inverseOps);
}

function recordMergesTouching(
  doc: Y.Doc,
  edge: {
    fields: readonly ['columnFrom' | 'rowFrom', 'columnTo' | 'rowTo'];
    targetId: string;
  },
  out: PlanningOpApplyResult,
): void {
  const [fieldA, fieldB] = edge.fields;
  const items = doc.getMap<Y.Map<unknown>>(DocShare.Items);
  for (const [id, item] of items.entries()) {
    if (
      item.get('deleted') !== true &&
      item.get('type') === PolicyItemType.enum.policy_merge &&
      (item.get(fieldA) === edge.targetId || item.get(fieldB) === edge.targetId)
    ) {
      recordItemRestore(doc, id, out.inverseOps);
    }
  }
}

function applyAddTable(
  doc: Y.Doc,
  op: Extract<PolicyEditOp, { op: 'add_table' }>,
  out: PlanningOpApplyResult,
): void {
  const added = addPolicyTable(doc, {
    title: op.title,
    at: op.at ?? nextTablePoint(doc),
  });
  out.createdIds.push(added.tableId);
  out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: added.tableId });
  for (const col of selectPolicyTable(doc, added.tableId)?.columns ?? []) {
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: col.id });
  }
  if (added.rowId) {
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: added.rowId });
  }
}

function applyPolicyTableOp(
  doc: Y.Doc,
  op: PolicyEditOp,
  out: PlanningOpApplyResult,
): boolean {
  switch (op.op) {
    case PolicyOp.AddTable:
      applyAddTable(doc, op, out);
      return true;
    case PolicyOp.UpdateTable:
      recordItemRestore(doc, op.tableId, out.inverseOps);
      assertFound(
        updatePolicyTable(doc, op.tableId, { title: op.title }),
        `정책 표를 찾을 수 없습니다(${op.tableId}).`,
      );
      return true;
    case PolicyOp.DeleteTable:
      recordTableChildren(doc, op.tableId, out);
      assertFound(
        deletePolicyTable(doc, op.tableId),
        `정책 표를 찾을 수 없습니다(${op.tableId}).`,
      );
      return true;
    case PolicyOp.AddColumn: {
      const colId = addPolicyColumn(doc, op.tableId, op.title);
      assertFound(colId, `정책 표를 찾을 수 없습니다(${op.tableId}).`);
      out.createdIds.push(colId);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: colId });
      return true;
    }
    case PolicyOp.RenameColumn:
      recordItemRestore(doc, op.columnId, out.inverseOps);
      assertFound(
        renamePolicyColumn(doc, op.columnId, op.title),
        `정책 열을 찾을 수 없습니다(${op.columnId}).`,
      );
      return true;
    case PolicyOp.DeleteColumn: {
      const tableId = findTableIdForColumn(doc, op.columnId);
      assertFound(tableId, `정책 열을 찾을 수 없습니다(${op.columnId}).`);
      recordMergesTouching(
        doc,
        { fields: ['columnFrom', 'columnTo'], targetId: op.columnId },
        out,
      );
      recordItemRestore(doc, op.columnId, out.inverseOps);
      assertFound(
        deletePolicyColumns(doc, tableId, [op.columnId]),
        `정책 열을 삭제할 수 없습니다(${op.columnId}).`,
      );
      return true;
    }
    default:
      return false;
  }
}

function applySetCell(
  doc: Y.Doc,
  op: Extract<PolicyEditOp, { op: 'set_cell' }>,
  out: PlanningOpApplyResult,
): void {
  const previousText = findCellText(doc, op.rowId, op.columnId);
  assertFound(
    setPolicyCell(doc, { rowId: op.rowId, columnId: op.columnId }, op.value),
    `정책 행을 찾을 수 없습니다(${op.rowId}).`,
  );
  out.inverseOps.push({
    kind: 'policy_cell_restore',
    rowId: op.rowId,
    columnId: op.columnId,
    previousText,
    afterText: op.value,
  });
}

function applyPolicyRowOp(
  doc: Y.Doc,
  op: PolicyEditOp,
  out: PlanningOpApplyResult,
): void {
  switch (op.op) {
    case PolicyOp.AddRow: {
      const rowId = addPolicyRow(doc, op.tableId);
      assertFound(rowId, '정책 행을 추가할 수 없습니다.');
      out.createdIds.push(rowId);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: rowId });
      if (op.cells) {
        applyNewRowCells(doc, op.tableId, rowId, op.cells);
      }
      break;
    }
    case PolicyOp.SetCell:
      applySetCell(doc, op, out);
      break;
    case PolicyOp.DeleteRow:
      recordMergesTouching(
        doc,
        { fields: ['rowFrom', 'rowTo'], targetId: op.rowId },
        out,
      );
      recordItemRestore(doc, op.rowId, out.inverseOps);
      deletePolicyRows(doc, [op.rowId]);
      break;
    case PolicyOp.AddRelation: {
      const id = addPolicyRelation(doc, {
        kind: 'row',
        from: op.fromRowId,
        to: op.toRowId,
        title: op.label,
      });
      assertFound(id, '정책 관계선을 추가할 수 없습니다.');
      out.createdIds.push(id);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
      break;
    }
    case PolicyOp.DeleteRelation:
      recordItemRestore(doc, op.relationId, out.inverseOps);
      assertFound(
        deletePolicyRelation(doc, op.relationId),
        `정책 관계선을 찾을 수 없습니다(${op.relationId}).`,
      );
      break;
  }
}

export function applyPolicyOps(
  doc: Y.Doc,
  ops: readonly PolicyEditOp[],
): PlanningOpApplyResult {
  const out = createApplyResult();
  for (const op of ops) {
    if (!applyPolicyTableOp(doc, op, out)) {
      applyPolicyRowOp(doc, op, out);
    }
  }
  return out;
}

export function policyTargetAnchorIds(ops: readonly PolicyEditOp[]): string[] {
  const ids = new Set<string>();
  for (const op of ops) {
    if (op.op === PolicyOp.SetCell || op.op === PolicyOp.DeleteRow) {
      ids.add(op.rowId);
    } else if (
      op.op === PolicyOp.UpdateTable ||
      op.op === PolicyOp.DeleteTable
    ) {
      ids.add(op.tableId);
    }
  }
  return [...ids];
}

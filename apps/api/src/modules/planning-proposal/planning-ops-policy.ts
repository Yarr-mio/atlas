import {
  addPolicyColumn,
  addPolicyRelation,
  addPolicyRow,
  addPolicyTable,
  deletePolicyColumns,
  deletePolicyRelation,
  deletePolicyRows,
  deletePolicyTable,
  renamePolicyColumn,
  selectPolicyTable,
  selectPolicyTableTitles,
  setPolicyCell,
  updatePolicyTable,
} from '@polaris/doc-model';
import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  type PolicyEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  assertFound,
  createApplyResult,
  makeSummary,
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

function applyPolicyTableOp(
  doc: Y.Doc,
  op: PolicyEditOp,
  out: PlanningOpApplyResult,
): boolean {
  switch (op.op) {
    case PolicyOp.AddTable: {
      const added = addPolicyTable(doc, {
        title: op.title,
        at: op.at ?? nextTablePoint(doc),
      });
      out.createdIds.push(added.tableId);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: added.tableId });
      if (added.rowId) {
        out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: added.rowId });
      }
      return true;
    }
    case PolicyOp.UpdateTable:
      recordItemRestore(doc, op.tableId, out.inverseOps);
      assertFound(
        updatePolicyTable(doc, op.tableId, { title: op.title }),
        `정책 표를 찾을 수 없습니다(${op.tableId}).`,
      );
      return true;
    case PolicyOp.DeleteTable:
      recordItemRestore(doc, op.tableId, out.inverseOps);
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
    case PolicyOp.SetCell: {
      const previousText = findCellText(doc, op.rowId, op.columnId);
      assertFound(
        setPolicyCell(
          doc,
          { rowId: op.rowId, columnId: op.columnId },
          op.value,
        ),
        `정책 행을 찾을 수 없습니다(${op.rowId}).`,
      );
      out.inverseOps.push({
        kind: 'policy_cell_restore',
        rowId: op.rowId,
        columnId: op.columnId,
        previousText,
      });
      break;
    }
    case PolicyOp.DeleteRow:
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

const POLICY_SUMMARY_LABEL: {
  [K in PolicyEditOp['op']]: (op: Extract<PolicyEditOp, { op: K }>) => string;
} = {
  add_table: (op) => `정책 표 추가 (${op.title})`,
  update_table: () => '정책 표 수정',
  delete_table: () => '정책 표 삭제',
  add_column: (op) => `정책 열 추가 (${op.title})`,
  rename_column: (op) => `정책 열 이름 변경 (${op.title})`,
  delete_column: () => '정책 열 삭제',
  add_row: () => '정책 행 추가',
  set_cell: () => '정책 셀 수정',
  delete_row: () => '정책 행 삭제',
  add_relation: (op) => `정책 관계선 추가${op.label ? ` (${op.label})` : ''}`,
  delete_relation: () => '정책 관계선 삭제',
};

export function summarizePolicyOps(
  ops: readonly PolicyEditOp[],
): DocumentProposalChangeSummary[] {
  return ops.map((op) => {
    const labelFn = POLICY_SUMMARY_LABEL[op.op] as (
      item: PolicyEditOp,
    ) => string;
    return makeSummary(classifyPlanningOpKind(op.op), labelFn(op));
  });
}

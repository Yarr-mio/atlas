import {
  addPolicyColumn,
  addPolicyRow,
  applyPolicyCellFormat,
  type CellFormatOption,
  clearPolicyCells,
  deletePolicyColumns,
  deletePolicyRows,
  deletePolicyTable,
  mergePolicyCells,
  movePolicyColumn,
  movePolicyRow,
  type PolicyCellRange,
  type PolicyTableStyle,
  renamePolicyColumn,
  setPolicyCell,
  setPolicyColumnWidth,
  setPolicyRowHeight,
  unmergePolicyCells,
  updatePolicyTable,
} from '@polaris/doc-model';
import { useMemo } from 'react';
import { NEW_COLUMN_TITLE } from '@/editors/policy/policy-config';
import { usePolicyEditor } from '@/editors/policy/policy-editor-context';
import type { CellRef } from '@/editors/policy/table-selection';

/** 표 하나의 doc-model 쓰기 명령. 모두 실행 취소 origin을 넘긴다(⌘Z) */
export function useTableCommands(tableId: string) {
  const { doc, undoOrigin: origin } = usePolicyEditor();
  return useMemo(
    () => ({
      setCell: (cell: CellRef, value: string) =>
        setPolicyCell(doc, cell, value, origin),
      formatCell: (cell: CellRef, option: CellFormatOption) =>
        applyPolicyCellFormat(doc, cell, option, origin),
      clearCells: (range: PolicyCellRange) =>
        clearPolicyCells(doc, tableId, range, origin),
      merge: (range: PolicyCellRange) =>
        mergePolicyCells(doc, tableId, range, origin),
      unmerge: (range: PolicyCellRange) =>
        unmergePolicyCells(doc, tableId, range, origin),
      addRow: () => addPolicyRow(doc, tableId, origin),
      deleteRows: (ids: readonly string[]) =>
        deletePolicyRows(doc, ids, origin),
      moveRow: (id: string, index: number) =>
        movePolicyRow(doc, id, index, origin),
      setRowHeight: (id: string, height: number) =>
        setPolicyRowHeight(doc, id, height, origin),
      addColumn: () => addPolicyColumn(doc, tableId, NEW_COLUMN_TITLE, origin),
      renameColumn: (id: string, title: string) =>
        renamePolicyColumn(doc, id, title, origin),
      deleteColumns: (ids: readonly string[]) =>
        deletePolicyColumns(doc, tableId, ids, origin),
      moveColumn: (id: string, index: number) =>
        movePolicyColumn(doc, id, index, origin),
      setColumnWidth: (id: string, width: number) =>
        setPolicyColumnWidth(doc, id, width, origin),
      updateTable: (style: Partial<PolicyTableStyle>) =>
        updatePolicyTable(doc, tableId, style, origin),
      deleteTable: () => deletePolicyTable(doc, tableId, origin),
    }),
    [doc, origin, tableId],
  );
}

export type TableCommands = ReturnType<typeof useTableCommands>;

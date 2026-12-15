import { PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { deleteItem, insertItem } from './commands.ts';
import {
  clearCellOf,
  cellTextOf,
  type PolicyCellRef,
  writeCellText,
} from './policy-cell-body.ts';
import { liveOfType } from './policy-item.ts';
import { boxOf, canMergeBox, mergesIn } from './policy-range.ts';
import { selectPolicyTable } from './policy-selectors.ts';
import {
  type CellBox,
  type PolicyCellRange,
  PolicyKey,
  type PolicyTableView,
} from './policy-structure.ts';

/** 셀 값을 평문으로 쓴다(줄마다 문단). 같은 글이면 쓰지 않는다. 셀 편집기는 본문에 바로 쓴다 */
export function setPolicyCell(
  doc: Y.Doc,
  { rowId, columnId }: PolicyCellRef,
  value: string,
  origin?: unknown,
): boolean {
  const row = liveOfType(doc, rowId, PolicyItemType.enum.policy_row);
  if (!row) {
    return false;
  }
  if (cellTextOf(row, columnId) !== value) {
    doc.transact(() => writeCellText(row, columnId, value), origin);
  }
  return true;
}

/** 범위 셀의 값만 지운다(POL-22 `셀 지우기`). 병합은 그대로다 */
export function clearPolicyCells(
  doc: Y.Doc,
  tableId: string,
  range: PolicyCellRange,
  origin?: unknown,
): boolean {
  const table = selectPolicyTable(doc, tableId);
  const box = table ? boxOf(table, range) : null;
  if (!table || !box) {
    return false;
  }
  const rows = table.rows.slice(box.rowStart, box.rowEnd + 1);
  const columns = table.columns.slice(box.columnStart, box.columnEnd + 1);
  doc.transact(() => {
    for (const { id } of rows) {
      const row = liveOfType(doc, id, PolicyItemType.enum.policy_row);
      if (!row) {
        continue;
      }
      for (const column of columns) {
        clearCellOf(row, column.id);
      }
    }
  }, origin);
  return true;
}

function cornersOf(table: PolicyTableView, box: CellBox) {
  return {
    [PolicyKey.RowFrom]: table.rows[box.rowStart]?.id ?? '',
    [PolicyKey.RowTo]: table.rows[box.rowEnd]?.id ?? '',
    [PolicyKey.ColumnFrom]: table.columns[box.columnStart]?.id ?? '',
    [PolicyKey.ColumnTo]: table.columns[box.columnEnd]?.id ?? '',
  };
}

/**
 * 범위를 한 칸으로 합친다(POL-22). 걸친 병합까지 넓혀 하나로 바꾼다.
 * 한 칸이거나 정책 코드 칸이 들면(DEC-07) 하지 않고 false
 */
export function mergePolicyCells(
  doc: Y.Doc,
  tableId: string,
  range: PolicyCellRange,
  origin?: unknown,
): boolean {
  const table = selectPolicyTable(doc, tableId);
  const box = table ? boxOf(table, range) : null;
  if (!table || !box || !canMergeBox(table.columns, box)) {
    return false;
  }
  doc.transact(() => {
    for (const merge of mergesIn(box, table.merges)) {
      deleteItem(doc, merge.id);
    }
    insertItem(doc, {
      id: crypto.randomUUID(),
      fields: {
        [PolicyKey.Type]: PolicyItemType.enum.policy_merge,
        [PolicyKey.Table]: tableId,
        ...cornersOf(table, box),
      },
    });
  }, origin);
  return true;
}

/** 범위에 걸친 병합을 푼다(POL-22). 가려졌던 셀 값이 다시 보인다. 푼 병합이 없으면 false */
export function unmergePolicyCells(
  doc: Y.Doc,
  tableId: string,
  range: PolicyCellRange,
  origin?: unknown,
): boolean {
  const table = selectPolicyTable(doc, tableId);
  const box = table ? boxOf(table, range) : null;
  const merges = table && box ? mergesIn(box, table.merges) : [];
  if (merges.length === 0) {
    return false;
  }
  doc.transact(() => {
    for (const merge of merges) {
      deleteItem(doc, merge.id);
    }
  }, origin);
  return true;
}

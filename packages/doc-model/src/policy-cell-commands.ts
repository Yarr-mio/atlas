import { PolicyItemType } from '@polaris/schema';
import type * as Y from 'yjs';
import { deleteItem, insertItem } from './commands.ts';
import {
  applyCellFormat,
  type CellFormatOption,
  parseCellFormat,
  serializeCellFormat,
} from './policy-cell-format.ts';
import { liveOfType } from './policy-item.ts';
import { boxOf, canMergeBox, mergesIn } from './policy-range.ts';
import { selectPolicyTable } from './policy-selectors.ts';
import {
  type CellBox,
  cellKey,
  formatKey,
  type PolicyCellRange,
  PolicyKey,
  type PolicyTableView,
} from './policy-structure.ts';

/** 셀 하나 = 행 id + 열 id */
export interface PolicyCellRef {
  readonly rowId: string;
  readonly columnId: string;
}

/** 셀 값을 쓴다(POL-21). 같은 값이면 쓰지 않는다 */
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
  const key = cellKey(columnId);
  if ((row.get(key) ?? '') !== value) {
    doc.transact(() => row.set(key, value), origin);
  }
  return true;
}

/** 셀 서식 메뉴에서 고른 것을 셀에 건다(POL-21). 셀 값은 그대로다 */
export function applyPolicyCellFormat(
  doc: Y.Doc,
  { rowId, columnId }: PolicyCellRef,
  option: CellFormatOption,
  origin?: unknown,
): boolean {
  const row = liveOfType(doc, rowId, PolicyItemType.enum.policy_row);
  if (!row) {
    return false;
  }
  const key = formatKey(columnId);
  const current = row.get(key);
  const next = applyCellFormat(
    parseCellFormat(typeof current === 'string' ? current : undefined),
    option,
  );
  doc.transact(() => row.set(key, serializeCellFormat(next)), origin);
  return true;
}

/** 범위 셀의 값만 지운다(POL-22 `셀 지우기`). 서식 · 병합은 그대로다 */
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
    for (const row of rows) {
      for (const column of columns) {
        if (row.cells[column.id] !== undefined) {
          setPolicyCell(doc, { rowId: row.id, columnId: column.id }, '');
        }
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

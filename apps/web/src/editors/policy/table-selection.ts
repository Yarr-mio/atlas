import {
  boxOf,
  type CellBox,
  type PolicyCellRange,
  type PolicyTableView,
} from '@polaris/doc-model';

/** 셀 하나 = 행 id + 열 id */
export interface CellRef {
  readonly rowId: string;
  readonly columnId: string;
}

export const SelectionKind = {
  Cells: 'cells',
  Rows: 'rows',
  Columns: 'columns',
} as const;

/** 표 카드 안 선택: 셀 범위(POL-22) · 행 범위 · 열 범위(POL-23). 끝은 id라 순서가 바뀌어도 따라간다 */
export type TableSelection =
  | {
      readonly kind: typeof SelectionKind.Cells;
      readonly anchor: CellRef;
      readonly focus: CellRef;
    }
  | {
      readonly kind: typeof SelectionKind.Rows | typeof SelectionKind.Columns;
      readonly anchor: string;
      readonly focus: string;
    };

export function cellRangeOf(anchor: CellRef, focus: CellRef): PolicyCellRange {
  return {
    rowFrom: anchor.rowId,
    rowTo: focus.rowId,
    columnFrom: anchor.columnId,
    columnTo: focus.columnId,
  };
}

function indexSpan(
  list: readonly { id: string }[],
  a: string,
  b: string,
): [number, number] | null {
  const from = list.findIndex((entry) => entry.id === a);
  const to = list.findIndex((entry) => entry.id === b);
  return from < 0 || to < 0 ? null : [Math.min(from, to), Math.max(from, to)];
}

/** 선택이 덮는 셀 사각형. 끝 행 · 열이 지워졌으면 null */
export function selectionBox(
  table: PolicyTableView,
  selection: TableSelection | null,
): CellBox | null {
  if (!selection) {
    return null;
  }
  if (selection.kind === SelectionKind.Cells) {
    return boxOf(table, cellRangeOf(selection.anchor, selection.focus));
  }
  const lastRow = table.rows.length - 1;
  const lastColumn = table.columns.length - 1;
  if (selection.kind === SelectionKind.Rows) {
    const rows = indexSpan(table.rows, selection.anchor, selection.focus);
    return rows
      ? {
          rowStart: rows[0],
          rowEnd: rows[1],
          columnStart: 0,
          columnEnd: lastColumn,
        }
      : null;
  }
  const columns = indexSpan(table.columns, selection.anchor, selection.focus);
  return columns
    ? {
        rowStart: 0,
        rowEnd: lastRow,
        columnStart: columns[0],
        columnEnd: columns[1],
      }
    : null;
}

export function inBox(
  box: CellBox | null,
  row: number,
  column: number,
): boolean {
  return (
    box !== null &&
    row >= box.rowStart &&
    row <= box.rowEnd &&
    column >= box.columnStart &&
    column <= box.columnEnd
  );
}

export function idsIn<T extends { id: string }>(
  list: readonly T[],
  start: number,
  end: number,
): string[] {
  return list.slice(start, end + 1).map((entry) => entry.id);
}

/** 셀 하나만 고른 상태인지(떼면 편집을 시작한다) */
export function isSingleCell(selection: TableSelection | null): boolean {
  return (
    selection?.kind === SelectionKind.Cells &&
    selection.anchor.rowId === selection.focus.rowId &&
    selection.anchor.columnId === selection.focus.columnId
  );
}

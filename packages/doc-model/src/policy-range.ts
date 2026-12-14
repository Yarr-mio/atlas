import { PolicyColumnRole } from '@polaris/schema';
import type {
  CellBox,
  PolicyCellRange,
  PolicyColumnView,
  PolicyMergeView,
  PolicyTableView,
} from './policy-structure.ts';

interface Ordered {
  readonly id: string;
}

function span(
  list: readonly Ordered[],
  from: string,
  to: string,
): [number, number] | null {
  const a = list.findIndex((entry) => entry.id === from);
  const b = list.findIndex((entry) => entry.id === to);
  if (a < 0 || b < 0) {
    return null;
  }
  return [Math.min(a, b), Math.max(a, b)];
}

export function intersects(a: CellBox, b: CellBox): boolean {
  return (
    a.rowStart <= b.rowEnd &&
    b.rowStart <= a.rowEnd &&
    a.columnStart <= b.columnEnd &&
    b.columnStart <= a.columnEnd
  );
}

/** 범위가 걸친 병합을 모두 덮을 때까지 넓힌다 */
export function expandBox(box: CellBox, merges: readonly CellBox[]): CellBox {
  let current = box;
  for (;;) {
    const next = merges
      .filter((merge) => intersects(current, merge))
      .reduce<CellBox>(
        (acc, merge) => ({
          rowStart: Math.min(acc.rowStart, merge.rowStart),
          rowEnd: Math.max(acc.rowEnd, merge.rowEnd),
          columnStart: Math.min(acc.columnStart, merge.columnStart),
          columnEnd: Math.max(acc.columnEnd, merge.columnEnd),
        }),
        current,
      );
    if (
      next.rowStart === current.rowStart &&
      next.rowEnd === current.rowEnd &&
      next.columnStart === current.columnStart &&
      next.columnEnd === current.columnEnd
    ) {
      return current;
    }
    current = next;
  }
}

/** id 범위 → 지금 순서의 사각형(병합까지 넓힘). 끝 행 · 열이 없으면 null */
export function boxOf(
  table: PolicyTableView,
  range: PolicyCellRange,
): CellBox | null {
  const rows = span(table.rows, range.rowFrom, range.rowTo);
  const columns = span(table.columns, range.columnFrom, range.columnTo);
  if (!rows || !columns) {
    return null;
  }
  return expandBox(
    {
      rowStart: rows[0],
      rowEnd: rows[1],
      columnStart: columns[0],
      columnEnd: columns[1],
    },
    table.merges,
  );
}

export function isCodeColumn(column: PolicyColumnView | undefined): boolean {
  return column?.role === PolicyColumnRole.enum.code;
}

export function boxHasCodeColumn(
  columns: readonly PolicyColumnView[],
  box: CellBox,
): boolean {
  return columns
    .slice(box.columnStart, box.columnEnd + 1)
    .some((column) => isCodeColumn(column));
}

const isSingleCell = (box: CellBox) =>
  box.rowStart === box.rowEnd && box.columnStart === box.columnEnd;

/** `셀 병합`을 켤 수 있는지: 두 칸 이상이고 정책 코드 칸이 없을 때(POL-22, DEC-07) */
export function canMergeBox(
  columns: readonly PolicyColumnView[],
  box: CellBox,
): boolean {
  return !isSingleCell(box) && !boxHasCodeColumn(columns, box);
}

export function mergesIn(
  box: CellBox,
  merges: readonly PolicyMergeView[],
): PolicyMergeView[] {
  return merges.filter((merge) => intersects(box, merge));
}

/**
 * 저장된 병합을 지금 순서로 푼다. 끝이 없어졌거나 한 칸이거나 코드 칸을 덮거나
 * 앞선 병합과 겹치면(동시 편집) 버린다. 가려진 셀 값은 문서에 그대로 남는다
 */
export function validMerges(
  columns: readonly PolicyColumnView[],
  rows: readonly Ordered[],
  stored: readonly (PolicyCellRange & { id: string })[],
): PolicyMergeView[] {
  const accepted: PolicyMergeView[] = [];
  for (const merge of stored) {
    const rowSpan = span(rows, merge.rowFrom, merge.rowTo);
    const columnSpan = span(columns, merge.columnFrom, merge.columnTo);
    if (!rowSpan || !columnSpan) {
      continue;
    }
    const box: CellBox = {
      rowStart: rowSpan[0],
      rowEnd: rowSpan[1],
      columnStart: columnSpan[0],
      columnEnd: columnSpan[1],
    };
    if (
      canMergeBox(columns, box) &&
      !accepted.some((other) => intersects(other, box))
    ) {
      accepted.push({ id: merge.id, ...box });
    }
  }
  return accepted;
}

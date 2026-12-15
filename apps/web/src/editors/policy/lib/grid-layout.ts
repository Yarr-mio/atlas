import type { PolicyTableView } from '@polaris/doc-model';
import {
  DEFAULT_COLUMN_WIDTH,
  DEFAULT_ROW_HEIGHT,
  EDGE_COLUMN_WIDTH,
  NUMBER_COLUMN_WIDTH,
} from '@/editors/policy/lib/policy-config';
import type { ResizePreview } from '@/editors/policy/hooks/use-resize';

/** CSS 격자 줄 번호: 1줄은 머리글, 1칸은 `#` */
export const HEADER_LINE = 1;
export const NUMBER_LINE = 1;
const FIRST_DATA_LINE = 2;

export const rowLine = (index: number): number => index + FIRST_DATA_LINE;
export const columnLine = (index: number): number => index + FIRST_DATA_LINE;

function sized(
  id: string,
  stored: number | undefined,
  fallback: number,
  preview: ResizePreview | null,
): number {
  return preview?.id === id ? preview.size : (stored ?? fallback);
}

export function columnWidthOf(
  column: PolicyTableView['columns'][number],
  preview: ResizePreview | null,
): number {
  return sized(column.id, column.width, DEFAULT_COLUMN_WIDTH, preview);
}

export function rowHeightOf(
  row: PolicyTableView['rows'][number],
  preview: ResizePreview | null,
): number {
  return sized(row.id, row.height, DEFAULT_ROW_HEIGHT, preview);
}

const px = (value: number) => `${value}px`;

/** 격자 열 · 행 크기. 행은 정한 높이보다 내용이 길면 늘어난다 */
export function gridTemplate(
  table: PolicyTableView,
  preview: ResizePreview | null,
): { gridTemplateColumns: string; gridTemplateRows: string } {
  const columns = table.columns.map((column) =>
    px(columnWidthOf(column, preview)),
  );
  const rows = table.rows.map(
    (row) => `minmax(${px(rowHeightOf(row, preview))}, auto)`,
  );
  return {
    gridTemplateColumns: [
      px(NUMBER_COLUMN_WIDTH),
      ...columns,
      px(EDGE_COLUMN_WIDTH),
    ].join(' '),
    gridTemplateRows: ['auto', ...rows].join(' '),
  };
}

export interface CellSpan {
  readonly rowSpan: number;
  readonly columnSpan: number;
}

const key = (row: number, column: number) => `${row}:${column}`;

/** 병합된 칸: 왼쪽 위 칸은 넓이, 가려진 칸은 null. 병합 밖 칸은 없음(1×1) */
export function spanMap(table: PolicyTableView): Map<string, CellSpan | null> {
  const spans = new Map<string, CellSpan | null>();
  for (const merge of table.merges) {
    for (let row = merge.rowStart; row <= merge.rowEnd; row += 1) {
      for (
        let column = merge.columnStart;
        column <= merge.columnEnd;
        column += 1
      ) {
        spans.set(key(row, column), null);
      }
    }
    spans.set(key(merge.rowStart, merge.columnStart), {
      rowSpan: merge.rowEnd - merge.rowStart + 1,
      columnSpan: merge.columnEnd - merge.columnStart + 1,
    });
  }
  return spans;
}

const SINGLE: CellSpan = { rowSpan: 1, columnSpan: 1 };

export function spanAt(
  spans: ReadonlyMap<string, CellSpan | null>,
  row: number,
  column: number,
): CellSpan | null {
  const span = spans.get(key(row, column));
  return span === undefined ? SINGLE : span;
}

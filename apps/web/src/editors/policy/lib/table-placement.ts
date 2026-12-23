import type { CanvasSize } from '@/editors/canvas';
import {
  DEFAULT_COLUMN_WIDTH,
  DEFAULT_ROW_HEIGHT,
  EDGE_COLUMN_WIDTH,
  NUMBER_COLUMN_WIDTH,
  TABLE_CHROME_HEIGHT,
} from '@/editors/policy/lib/policy-config';

/** 기본 너비 열 · 기본 높이 행으로 만든 새 표의 카드 크기 어림값 */
export function estimateTableSize(
  columnCount: number,
  rowCount: number,
): CanvasSize {
  return {
    width:
      NUMBER_COLUMN_WIDTH +
      columnCount * DEFAULT_COLUMN_WIDTH +
      EDGE_COLUMN_WIDTH,
    height: TABLE_CHROME_HEIGHT + rowCount * DEFAULT_ROW_HEIGHT,
  };
}

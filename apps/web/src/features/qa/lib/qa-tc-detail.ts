import type { QaTcContent, QaTcRow, QaTcSheet } from '@polaris/schema';
import { rowNameLabel } from '@/features/qa/lib/qa-tc-view';

export const QA_TC_DELETED_NOTICE = '삭제된 테스트 케이스입니다';

export interface QaTcLiveRow {
  sheet: QaTcSheet;
  row: QaTcRow;
  index: number;
}

/** 시트와 행 ID로 살아 있는 TC 행 조회 */
export function liveQaTcRow(
  content: QaTcContent,
  sheetId: string,
  rowId: string,
): QaTcLiveRow | null {
  const sheet = content.sheets.find((item) => item.id === sheetId);
  if (!sheet) {
    return null;
  }
  const index = sheet.rows.findIndex((item) => item.id === rowId);
  const row = sheet.rows[index];
  if (!row) {
    return null;
  }
  return { sheet, row, index };
}

export function qaTcOpenLabel(name: string, index: number): string {
  return `${rowNameLabel(name, index)} 상세 보기`;
}

export function qaTcPanelTitle(live: QaTcLiveRow | null): string {
  if (!live) {
    return QA_TC_DELETED_NOTICE;
  }
  return rowNameLabel(live.row.name, live.index);
}

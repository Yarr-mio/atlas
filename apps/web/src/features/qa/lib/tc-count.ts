import type { QaTcContent } from '@polaris/schema';

/** 통합 문서의 모든 시트 행 수 */
export function tcCountOf(content: QaTcContent): number {
  return content.sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0);
}

import { qaTcRowOutcome } from '@polaris/doc-model';
import { QaTcResult, type QaTcColumn, type QaTcRow } from '@polaris/schema';

export { qaTcRowOutcome };

/** 결과, Status, 환경별 결과 중 실패가 있으면 버그 리포트 대상 */
export function qaTcRowNeedsBugReport(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): boolean {
  return qaTcRowOutcome(row, columns) === QaTcResult.enum.fail;
}

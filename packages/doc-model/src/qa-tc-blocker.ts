import {
  QaBlockerState,
  type QaBlockerCondition,
  type QaBlockerTc,
  qaBugTcNumber,
  type QaTcColumn,
  type QaTcContent,
  QaTcResult,
  type QaTcRow,
} from '@polaris/schema';
import {
  isQaTcResultColumn,
  qaTcColumnResult,
  qaTcRowResults,
} from './qa-tc-outcome.ts';

const SECOND_ROUND_MARK = '2차';
const { pass: PASS, fail: FAIL, in_progress: IN_PROGRESS } = QaTcResult.enum;

/** 재검증 결과를 적는 2차 열, 열 제목이나 이름으로 구분 */
export function isQaTcSecondRound(column: {
  title: string;
  label: string;
}): boolean {
  return (
    column.title.includes(SECOND_ROUND_MARK) ||
    column.label.includes(SECOND_ROUND_MARK)
  );
}

/** 2차 결과가 있으면 2차만, 없으면 행의 모든 결과 */
function latestResults(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): QaTcResult[] {
  const second = columns
    .filter((column) => isQaTcResultColumn(column) && isQaTcSecondRound(column))
    .map((column) => qaTcColumnResult(row, column))
    .filter((value) => value !== null);
  return second.length > 0
    ? second
    : qaTcRowResults(row, columns).filter((value) => value !== null);
}

/** 통과면 null, 진행 중이 하나라도 있으면 통과로 보지 않음 */
function blockerState(
  row: QaTcRow,
  columns: readonly QaTcColumn[],
): QaBlockerState | null {
  const values = latestResults(row, columns);
  if (values.includes(FAIL)) {
    return QaBlockerState.enum.fail;
  }
  if (values.includes(IN_PROGRESS)) {
    return QaBlockerState.enum.in_progress;
  }
  return values.includes(PASS) ? null : QaBlockerState.enum.not_run;
}

/** 배포 차단으로 표시한 TC의 통과 여부, 하나도 없으면 미충족 */
export function qaTcBlockerCondition(content: QaTcContent): QaBlockerCondition {
  const remaining: QaBlockerTc[] = [];
  let total = 0;
  for (const sheet of content.sheets) {
    sheet.rows.forEach((row, index) => {
      if (!row.blocker) {
        return;
      }
      total += 1;
      const state = blockerState(row, sheet.columns);
      if (state !== null) {
        remaining.push({ key: row.name.trim() || qaBugTcNumber(index), state });
      }
    });
  }
  return {
    met: total > 0 && remaining.length === 0,
    passed: total - remaining.length,
    total,
    remaining,
  };
}

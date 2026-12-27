import {
  type QaRoundCounts,
  type QaTcColumn,
  type QaTcContent,
  QaTcResult,
  type QaTcRow,
} from '@polaris/schema';
import { isQaTcSecondRound } from './qa-tc-blocker.ts';
import {
  isQaTcResultColumn,
  qaTcColumnResult,
  qaTcResultState,
  qaTcRowBlank,
  qaTcRowResults,
} from './qa-tc-outcome.ts';

export interface QaTcRounds {
  first: QaRoundCounts;
  /** 2차 결과 열이 없으면 null */
  second: QaRoundCounts | null;
  /** 2차에서 실패한 행 id, 버그 리포트의 회차 구분용 */
  secondFailedRowIds: string[];
}

const { fail: FAIL } = QaTcResult.enum;

const COUNT_KEY = {
  pass: 'pass',
  fail: 'fail',
  in_progress: 'inProgress',
  not_run: 'notRun',
} as const;

function emptyCounts(): QaRoundCounts {
  return { pass: 0, fail: 0, inProgress: 0, notRun: 0 };
}

/** 쓴 내용과 결과가 모두 없는 행 */
function unusedRow(row: QaTcRow, columns: readonly QaTcColumn[]): boolean {
  return (
    qaTcRowBlank(row, columns) &&
    qaTcRowResults(row, columns).every((value) => value === null)
  );
}

/** 2차 열을 뺀 행의 모든 결과의 상태 */
function firstState(row: QaTcRow, firstColumns: readonly QaTcColumn[]) {
  return qaTcResultState(qaTcRowResults(row, firstColumns));
}

/** 회차별 TC 수, 2차는 결과를 적었거나 1차에서 실패한 재테스트 대상만 셈 */
export function qaTcRounds(content: QaTcContent): QaTcRounds {
  const first = emptyCounts();
  const second = emptyCounts();
  const secondFailedRowIds: string[] = [];
  let hasSecond = false;
  for (const { columns, rows } of content.sheets) {
    const secondColumns = columns.filter(
      (column) => isQaTcResultColumn(column) && isQaTcSecondRound(column),
    );
    const firstColumns = columns.filter(
      (column) => !secondColumns.includes(column),
    );
    hasSecond ||= secondColumns.length > 0;
    for (const row of rows.filter((item) => !unusedRow(item, columns))) {
      const firstResult = firstState(row, firstColumns);
      first[COUNT_KEY[firstResult]] += 1;
      const values = secondColumns.map((column) =>
        qaTcColumnResult(row, column),
      );
      const written = values.some((value) => value !== null);
      if (!written && (secondColumns.length === 0 || firstResult !== FAIL)) {
        continue;
      }
      const secondResult = qaTcResultState(values);
      second[COUNT_KEY[secondResult]] += 1;
      if (secondResult === FAIL) {
        secondFailedRowIds.push(row.id);
      }
    }
  }
  return { first, second: hasSecond ? second : null, secondFailedRowIds };
}

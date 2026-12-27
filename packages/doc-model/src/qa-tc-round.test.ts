import type { QaTcColumn, QaTcRow } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { defaultQaTcContent, qaTcRounds } from './index.ts';

const FIRST = '00000000-0000-4000-8000-000000000011';
const SECOND = '00000000-0000-4000-8000-000000000012';
const IPHONE = '00000000-0000-4000-8000-000000000013';
const FIRST_COLUMN: QaTcColumn = {
  id: FIRST,
  label: '',
  title: '1차',
  type: 'status',
};
const IPHONE_COLUMN: QaTcColumn = {
  id: IPHONE,
  label: '',
  title: 'iPhone',
  kind: 'env_result',
};
const SECOND_COLUMN: QaTcColumn = {
  id: SECOND,
  label: '',
  title: '2차',
  type: 'status',
};
const NONE = { pass: 0, fail: 0, inProgress: 0, notRun: 0 };

function row(
  cells: Record<string, string>,
  extra: Partial<QaTcRow> = {},
): QaTcRow {
  return {
    id: crypto.randomUUID(),
    name: 'TC',
    result: null,
    note: '',
    cells,
    ...extra,
  };
}

function sheet(columns: QaTcColumn[], rows: QaTcRow[]) {
  return { id: crypto.randomUUID(), name: '시트', columns, rows };
}

describe('회차별 TC 수', () => {
  it('TC가 없거나 새 시트의 빈 행만 있으면 1차가 모두 0이다', () => {
    const empty = { first: NONE, second: null, secondFailedRowIds: [] };
    expect(qaTcRounds({ sheets: [] })).toEqual(empty);
    expect(qaTcRounds(defaultQaTcContent()).first).toEqual(NONE);
  });

  it('2차 열이 없으면 행 결과와 모든 결과 열을 1차로 센다', () => {
    const rows = [
      row({}, { result: 'pass' }),
      row({ [FIRST]: 'pass', [IPHONE]: '실패' }),
      row({ [FIRST]: 'pass', [IPHONE]: '진행 중' }),
      row({}),
    ];
    expect(
      qaTcRounds({ sheets: [sheet([FIRST_COLUMN, IPHONE_COLUMN], rows)] }),
    ).toEqual({
      first: { pass: 1, fail: 1, inProgress: 1, notRun: 1 },
      second: null,
      secondFailedRowIds: [],
    });
  });

  it('2차는 결과를 적은 TC와 1차에서 실패한 TC만 센다', () => {
    const failedAgain = row({ [FIRST]: 'fail', [SECOND]: 'fail' });
    const rows = [
      row({ [FIRST]: 'pass' }),
      row({ [FIRST]: 'pass', [SECOND]: 'pass' }),
      row({ [FIRST]: 'fail', [SECOND]: 'pass' }),
      failedAgain,
      row({ [FIRST]: 'fail', [SECOND]: 'todo' }),
      row({}),
    ];
    expect(
      qaTcRounds({ sheets: [sheet([FIRST_COLUMN, SECOND_COLUMN], rows)] }),
    ).toEqual({
      first: { pass: 2, fail: 3, inProgress: 0, notRun: 1 },
      second: { pass: 2, fail: 1, inProgress: 0, notRun: 1 },
      secondFailedRowIds: [failedAgain.id],
    });
  });

  it('2차 열이 없는 시트의 실패는 2차 대상으로 세지 않는다', () => {
    const rounds = qaTcRounds({
      sheets: [
        sheet([FIRST_COLUMN], [row({ [FIRST]: 'fail' })]),
        sheet([FIRST_COLUMN, SECOND_COLUMN], [row({ [FIRST]: 'pass' })]),
      ],
    });
    expect(rounds.first).toEqual({ ...NONE, pass: 1, fail: 1 });
    expect(rounds.second).toEqual(NONE);
  });
});

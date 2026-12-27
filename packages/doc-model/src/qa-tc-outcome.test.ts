import type { QaTcColumn, QaTcRow } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  qaTcRowBlank,
  qaTcRowInProgress,
  qaTcRowOutcome,
  qaTcRowTitle,
} from './index.ts';

const TEXT = '00000000-0000-4000-8000-000000000010';
const STATUS = '00000000-0000-4000-8000-000000000011';
const ENV = '00000000-0000-4000-8000-000000000012';
const COLUMNS: QaTcColumn[] = [
  { id: STATUS, label: '', title: '진행', type: 'status' },
  { id: TEXT, label: '', title: '테스트 항목', type: 'text' },
  { id: ENV, label: '', title: 'iPhone', kind: 'env_result' },
];

function row(extra: Partial<QaTcRow> = {}): QaTcRow {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    name: '',
    result: null,
    note: '',
    cells: {},
    ...extra,
  };
}

describe('TC 행 실행 여부', () => {
  it.each([
    [{}, null, false],
    [{ cells: { [STATUS]: 'todo' } }, null, false],
    [{ cells: { [STATUS]: 'in_progress' } }, null, true],
    [{ result: 'in_progress' as const }, null, true],
    [{ cells: { [ENV]: '진행 중' } }, null, true],
    [{ cells: { [STATUS]: 'in_progress', [ENV]: '성공' } }, 'pass', false],
    [{ result: 'pass' as const, cells: { [ENV]: '실패' } }, 'fail', false],
  ])('%o의 결과와 진행 중을 판정한다', (extra, outcome, inProgress) => {
    expect(qaTcRowOutcome(row(extra), COLUMNS)).toBe(outcome);
    expect(qaTcRowInProgress(row(extra), COLUMNS)).toBe(inProgress);
  });

  it('직접 만든 Status 선택지는 이름으로 판정한다', () => {
    const custom: QaTcColumn[] = [
      {
        id: STATUS,
        label: '',
        title: '진행',
        type: 'status',
        options: [{ id: 'opt-1', label: '완료' }],
      },
    ];
    expect(qaTcRowOutcome(row({ cells: { [STATUS]: 'opt-1' } }), custom)).toBe(
      'pass',
    );
  });
});

describe('TC 행 내용', () => {
  it('결과만 있거나 공백뿐이면 빈 행이다', () => {
    expect(qaTcRowBlank(row(), COLUMNS)).toBe(true);
    expect(
      qaTcRowBlank(row({ cells: { [STATUS]: 'todo', [TEXT]: ' ' } }), COLUMNS),
    ).toBe(true);
    expect(qaTcRowBlank(row({ name: 'TC1' }), COLUMNS)).toBe(false);
    expect(qaTcRowBlank(row({ cells: { [TEXT]: '로그인' } }), COLUMNS)).toBe(
      false,
    );
  });

  it('제목은 텍스트 칸을 먼저 쓰고 없으면 행 이름을 쓴다', () => {
    const named = { name: 'TC1' };
    expect(
      qaTcRowTitle(
        row({ ...named, cells: { [STATUS]: 'todo', [TEXT]: '로그인' } }),
        COLUMNS,
      ),
    ).toBe('로그인');
    expect(qaTcRowTitle(row(named), COLUMNS)).toBe('TC1');
  });
});

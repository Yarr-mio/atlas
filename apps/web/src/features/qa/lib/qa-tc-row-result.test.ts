import { describe, expect, it } from 'vitest';
import { qaTcRowNeedsBugReport, qaTcRowOutcome } from './qa-tc-row-result';

const STATUS = '00000000-0000-4000-8000-000000000010';

describe('TC 행 성공 실패', () => {
  it('상태 열이 실패면 실패를 준다', () => {
    expect(
      qaTcRowOutcome(
        {
          id: '00000000-0000-4000-8000-000000000001',
          name: 'TC-1',
          result: 'fail',
          note: '',
          cells: {},
        },
        [],
      ),
    ).toBe('fail');
  });

  it('Status 칸이 성공이면 성공을 준다', () => {
    expect(
      qaTcRowOutcome(
        {
          id: '00000000-0000-4000-8000-000000000001',
          name: 'TC-1',
          result: null,
          note: '',
          cells: { [STATUS]: 'pass' },
        },
        [
          {
            id: STATUS,
            label: '',
            title: '진행',
            type: 'status',
          },
        ],
      ),
    ).toBe('pass');
  });

  it('실패와 성공이 같이 있으면 실패를 준다', () => {
    expect(
      qaTcRowOutcome(
        {
          id: '00000000-0000-4000-8000-000000000001',
          name: 'TC-1',
          result: 'pass',
          note: '',
          cells: { [STATUS]: 'fail' },
        },
        [
          {
            id: STATUS,
            label: '',
            title: '진행',
            type: 'status',
          },
        ],
      ),
    ).toBe('fail');
  });

  it('결과가 실패면 버그 리포트 대상으로 본다', () => {
    expect(
      qaTcRowNeedsBugReport(
        {
          id: '00000000-0000-4000-8000-000000000001',
          name: 'TC-1',
          result: 'fail',
          note: '',
          cells: {},
        },
        [],
      ),
    ).toBe(true);
  });

  it('환경별 결과가 실패면 버그 리포트 대상으로 본다', () => {
    expect(
      qaTcRowNeedsBugReport(
        {
          id: '00000000-0000-4000-8000-000000000001',
          name: 'TC-1',
          result: null,
          note: '',
          cells: { [STATUS]: 'fail' },
        },
        [
          {
            id: STATUS,
            label: '',
            title: 'iPhone',
            kind: 'env_result',
          },
        ],
      ),
    ).toBe(true);
  });
});

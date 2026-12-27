import type { QaCaseActivity } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  blockerDetail,
  canRequestCompletion,
  currentRequest,
  openBugDetail,
  roundBugLabel,
} from '@/features/qa/lib/completion';

const HANEUL = '0193f6b0-0000-7000-8000-000000000001';
const SEOYEON = '0193f6b0-0000-7000-8000-000000000002';
const assignees = [{ userId: HANEUL, name: '하늘' }];

function activity(id: string, type: QaCaseActivity['type']): QaCaseActivity {
  return {
    id,
    type,
    actor: { userId: HANEUL, name: '하늘' },
    memo: null,
    createdAt: '2026-12-25T00:00:00.000Z',
  };
}

describe('완료 조건 설명', () => {
  it('배포 차단 TC의 통과 수와 남은 TC를 보인다', () => {
    expect(
      blockerDetail({ met: false, passed: 0, total: 0, remaining: [] }),
    ).toBe('배포 차단으로 표시한 TC 없음');
    expect(
      blockerDetail({ met: true, passed: 12, total: 12, remaining: [] }),
    ).toBe('12 / 12');
    expect(
      blockerDetail({
        met: false,
        passed: 10,
        total: 12,
        remaining: [
          { key: 'TC-07', state: 'fail' },
          { key: 'TC-08', state: 'not_run' },
        ],
      }),
    ).toBe('10 / 12 · TC-07 실패 · TC-08 미실행');
  });

  it('열린 리포트가 많으면 다섯 개까지만 이름을 보인다', () => {
    const open = [1, 2, 3, 4, 5, 6, 7].map((seq) => ({
      key: `BUG-${seq}`,
      severity: 'major' as const,
    }));
    expect(openBugDetail({ met: true, open: [] })).toBe('열린 리포트 없음');
    expect(openBugDetail({ met: false, open })).toBe(
      'BUG-1 Major · BUG-2 Major · BUG-3 Major · BUG-4 Major · BUG-5 Major 외 2',
    );
  });
});

describe('완료 요청', () => {
  it('담당자만, 확인 대기와 완료가 아닐 때 요청한다', () => {
    const item = { status: 'second_test' as const, assignees };
    expect(canRequestCompletion(HANEUL, item)).toBe(true);
    expect(canRequestCompletion(SEOYEON, item)).toBe(false);
    expect(canRequestCompletion(undefined, item)).toBe(false);
    for (const status of ['awaiting_confirmation', 'done'] as const) {
      expect(canRequestCompletion(HANEUL, { ...item, status })).toBe(false);
    }
  });

  it('확인 대기와 완료에서만 마지막 요청을 보인다', () => {
    const activities = [
      activity('a', 'completion_requested'),
      activity('b', 'completion_returned'),
      activity('c', 'completion_requested'),
      activity('d', 'completion_confirmed'),
    ];
    expect(currentRequest('done', activities)?.id).toBe('c');
    expect(currentRequest('second_test', activities)).toBeUndefined();
    expect(currentRequest('done', [])).toBeUndefined();
  });
});

describe('회차별 버그 문구', () => {
  it('Critical과 Major는 번호만, 나머지는 심각도를 붙인다', () => {
    expect(roundBugLabel({ key: 'BUG-11', severity: 'critical' })).toBe(
      'BUG-11',
    );
    expect(roundBugLabel({ key: 'BUG-12', severity: 'major' })).toBe('BUG-12');
    expect(roundBugLabel({ key: 'BUG-13', severity: 'minor' })).toBe(
      'BUG-13(Minor)',
    );
    expect(roundBugLabel({ key: 'BUG-14', severity: null })).toBe('BUG-14');
  });
});

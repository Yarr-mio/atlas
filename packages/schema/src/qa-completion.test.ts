import { describe, expect, it } from 'vitest';
import {
  QA_COMPLETION_MEMO_MAX,
  QaCaseStatus,
  qaCompletionMet,
  qaCompletionRequestable,
  RequestQaCompletionInput,
} from './index.ts';

const blockers = { met: true, passed: 1, total: 1, remaining: [] };
const bugs = { met: true, open: [] };

describe('QA 건 완료 조건', () => {
  it('확인 대기와 완료에서는 완료를 요청할 수 없다', () => {
    expect(QaCaseStatus.options.filter(qaCompletionRequestable)).toEqual([
      'preparing',
      'in_progress',
      'first_test',
      'second_test',
    ]);
  });

  it('두 조건을 모두 채워야 충족이다', () => {
    expect(qaCompletionMet({ blockers, bugs })).toBe(true);
    expect(
      qaCompletionMet({ blockers: { ...blockers, met: false }, bugs }),
    ).toBe(false);
    expect(qaCompletionMet({ blockers, bugs: { ...bugs, met: false } })).toBe(
      false,
    );
  });

  it('메모는 앞뒤 공백을 빼고 상한을 넘으면 거절한다', () => {
    expect(RequestQaCompletionInput.parse({ memo: '  ' }).memo).toBe('');
    expect(
      RequestQaCompletionInput.safeParse({
        memo: '가'.repeat(QA_COMPLETION_MEMO_MAX + 1),
      }).success,
    ).toBe(false);
  });
});

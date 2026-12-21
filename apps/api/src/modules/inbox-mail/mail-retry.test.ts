import { describe, expect, it } from 'vitest';
import { MINUTE_MS } from '@/common/time/durations.ts';
import {
  isAttemptDue,
  isLastAttempt,
  MAIL_MAX_ATTEMPTS,
  nextAttemptAt,
} from '@/modules/inbox-mail/mail-retry.ts';

const LAST = new Date('2026-12-21T00:00:00Z');

function after(minutes: number): Date {
  return new Date(LAST.getTime() + minutes * MINUTE_MS);
}

describe('mail-retry', () => {
  it('아직 시도하지 않은 행은 바로 보낸다', () => {
    expect(isAttemptDue({ attempts: 0, lastAttemptAt: null }, LAST)).toBe(true);
  });

  it.each([
    [1, 1],
    [2, 5],
    [3, 30],
  ])('%i번 실패 뒤에는 %i분 뒤 다시 시도한다', (attempts, minutes) => {
    const state = { attempts, lastAttemptAt: LAST };
    expect(nextAttemptAt(state)).toEqual(after(minutes));
    expect(isAttemptDue(state, after(minutes))).toBe(true);
    expect(isAttemptDue(state, new Date(after(minutes).getTime() - 1))).toBe(
      false,
    );
  });

  it('첫 시도와 다시 시도 3번이 다 실패하면 더 시도하지 않는다', () => {
    expect(MAIL_MAX_ATTEMPTS).toBe(4);
    const state = { attempts: MAIL_MAX_ATTEMPTS, lastAttemptAt: LAST };
    expect(nextAttemptAt(state)).toBeNull();
    expect(isAttemptDue(state, after(24 * 60))).toBe(false);
    expect(isLastAttempt(MAIL_MAX_ATTEMPTS - 1)).toBe(false);
    expect(isLastAttempt(MAIL_MAX_ATTEMPTS)).toBe(true);
  });
});

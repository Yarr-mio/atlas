import { MINUTE_MS } from '@/common/time/durations.ts';

const FIRST_RETRY_MINUTES = 1;
const SECOND_RETRY_MINUTES = 5;
const THIRD_RETRY_MINUTES = 30;

/** 실패 뒤 다시 시도하기까지 기다리는 시간. n번째 실패 뒤에는 n번째 값을 기다린다 (2026-12-09 결정) */
export const MAIL_RETRY_DELAYS_MS = [
  FIRST_RETRY_MINUTES * MINUTE_MS,
  SECOND_RETRY_MINUTES * MINUTE_MS,
  THIRD_RETRY_MINUTES * MINUTE_MS,
] as const;

/** 첫 시도 + 다시 시도 3번 */
export const MAIL_MAX_ATTEMPTS = 1 + MAIL_RETRY_DELAYS_MS.length;

export interface MailAttemptState {
  attempts: number;
  lastAttemptAt: Date | null;
}

/** 다음 시도 시각. 더 시도하지 않으면 null */
export function nextAttemptAt(state: MailAttemptState): Date | null {
  if (state.attempts >= MAIL_MAX_ATTEMPTS) {
    return null;
  }
  const delay = MAIL_RETRY_DELAYS_MS[state.attempts - 1];
  if (delay === undefined || state.lastAttemptAt === null) {
    return new Date(0);
  }
  return new Date(state.lastAttemptAt.getTime() + delay);
}

/** now에 보낼 차례인가 */
export function isAttemptDue(state: MailAttemptState, now: Date): boolean {
  const at = nextAttemptAt(state);
  return at !== null && at.getTime() <= now.getTime();
}

/** 이번 실패가 마지막 시도였는가 */
export function isLastAttempt(failedAttempts: number): boolean {
  return failedAttempts >= MAIL_MAX_ATTEMPTS;
}

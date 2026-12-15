import { EmailCodePolicy } from '@polaris/schema';
import { HOUR_MS, MINUTE_MS, SECOND_MS } from '@/common/time/durations.ts';

// 리뷰(2026-12-17): 시간 단위 상수를 common/time/durations로 옮겼다

const TTL_MS = EmailCodePolicy.ttlMinutes * MINUTE_MS;
const RESEND_MS = EmailCodePolicy.resendSeconds * SECOND_MS;

/** 지난 1시간 안에 보낸 시각들 */
export interface SendHistory {
  byEmail: readonly Date[];
  /** IP를 모르면 빈 배열 */
  byIp: readonly Date[];
}

/** 시간당 한도를 채웠으면 가장 오래된 발송이 1시간 창을 벗어나는 시각 */
function hourlyReopensAt(
  sentAt: readonly Date[],
  limit: number,
): number | null {
  if (sentAt.length < limit) {
    return null;
  }
  const ascending = sentAt.map((d) => d.getTime()).sort((a, b) => a - b);
  return (ascending[sentAt.length - limit] ?? 0) + HOUR_MS;
}

/** 지금 보낼 수 없으면 기다릴 초, 보낼 수 있으면 null (재발송 60초 · 주소당 · IP당 시간당 한도) */
export function sendRetryAfterSeconds(
  history: SendHistory,
  now: Date,
): number | null {
  const latest = Math.max(0, ...history.byEmail.map((d) => d.getTime()));
  const reopensAt = Math.max(
    latest + RESEND_MS,
    hourlyReopensAt(history.byEmail, EmailCodePolicy.perEmailPerHour) ?? 0,
    hourlyReopensAt(history.byIp, EmailCodePolicy.perIpPerHour) ?? 0,
  );
  const waitMs = reopensAt - now.getTime();
  return waitMs > 0 ? Math.ceil(waitMs / SECOND_MS) : null;
}

export function codeExpiresAt(now: Date): Date {
  return new Date(now.getTime() + TTL_MS);
}

/** 인증번호 행 중 판정에 쓰는 값 */
export interface CodeRecord {
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
}

/** 만료 · 사용함 · 5번 틀림이면 다시 받아야 한다 */
export function isCodeUsable(record: CodeRecord, now: Date): boolean {
  return (
    record.consumedAt === null &&
    record.expiresAt.getTime() > now.getTime() &&
    record.attempts < EmailCodePolicy.maxAttempts
  );
}

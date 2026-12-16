import { DAY_MS } from '@/common/time/durations.ts';

/** 이메일 초대 · 재발송의 만료 (AC-7) */
export const EMAIL_INVITE_DAYS = 7;

export function daysFrom(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

/** 웹의 A03 초대 수락 경로 */
export function inviteUrl(appOrigin: string, token: string): string {
  return `${appOrigin}/invite/${token}`;
}

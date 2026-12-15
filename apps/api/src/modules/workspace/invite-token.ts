import { DAY_MS } from '@/common/time/durations.ts';

// 리뷰(2026-12-17): 시간 단위 상수를 common/time/durations로 옮겼다
// 리뷰(2026-12-17): newInviteToken · hashInviteToken(세션 토큰과 같은 본문)을 지우고 common/crypto/token을 쓴다

/** 이메일 초대 · 재발송의 만료 (AC-7) */
export const EMAIL_INVITE_DAYS = 7;

export function daysFrom(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

/** 웹의 A03 초대 수락 경로 */
export function inviteUrl(appOrigin: string, token: string): string {
  return `${appOrigin}/invite/${token}`;
}

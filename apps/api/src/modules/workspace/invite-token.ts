import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;
const DAY_MS = 86_400_000;

/** 이메일 초대 · 재발송의 만료 (AC-7) */
export const EMAIL_INVITE_DAYS = 7;

/** 초대 링크 · 메일에 싣는 무작위 값 (AC-7) */
export function newInviteToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/** DB에는 해시만 둔다 (AC-7) */
export function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function daysFrom(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

/** 웹의 A03 초대 수락 경로 */
export function inviteUrl(appOrigin: string, token: string): string {
  return `${appOrigin}/invite/${token}`;
}

import { describe, expect, it } from 'vitest';
import {
  codeExpiresAt,
  isCodeUsable,
  sendRetryAfterSeconds,
} from '@/modules/auth/email-code-policy.ts';

const NOW = new Date('2026-12-10T12:00:00Z');
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);
const times = (count: number, everySeconds: number, startAgo: number) =>
  Array.from({ length: count }, (_, i) => ago(startAgo - i * everySeconds));

describe('sendRetryAfterSeconds (AC-9 발송 한도)', () => {
  it('보낸 적이 없으면 바로 보낼 수 있다', () => {
    expect(sendRetryAfterSeconds({ byEmail: [], byIp: [] }, NOW)).toBeNull();
  });

  it('재발송은 60초 간격이다', () => {
    expect(
      sendRetryAfterSeconds({ byEmail: [ago(20)], byIp: [ago(20)] }, NOW),
    ).toBe(40);
    expect(
      sendRetryAfterSeconds({ byEmail: [ago(60)], byIp: [ago(60)] }, NOW),
    ).toBeNull();
  });

  it('주소당 시간당 5회: 다섯 번째 뒤에는 가장 오래된 발송이 1시간을 넘길 때까지 막는다', () => {
    const byEmail = times(5, 120, 3000);
    expect(
      sendRetryAfterSeconds({ byEmail: byEmail.slice(0, 4), byIp: [] }, NOW),
    ).toBeNull();
    expect(sendRetryAfterSeconds({ byEmail, byIp: [] }, NOW)).toBe(600);
  });

  it('IP당 시간당 20회', () => {
    const byIp = times(20, 60, 1800);
    expect(
      sendRetryAfterSeconds({ byEmail: [], byIp: byIp.slice(0, 19) }, NOW),
    ).toBeNull();
    expect(sendRetryAfterSeconds({ byEmail: [], byIp }, NOW)).toBe(1800);
  });

  it('여러 제한이 겹치면 가장 오래 기다리는 쪽을 따른다', () => {
    expect(
      sendRetryAfterSeconds(
        { byEmail: [ago(10)], byIp: times(20, 60, 3590) },
        NOW,
      ),
    ).toBe(50);
  });
});

describe('isCodeUsable (AC-9 번호 유효)', () => {
  const fresh = {
    attempts: 0,
    expiresAt: codeExpiresAt(NOW),
    consumedAt: null,
  };

  it('10분 유효', () => {
    expect(codeExpiresAt(NOW).getTime() - NOW.getTime()).toBe(600_000);
    expect(isCodeUsable(fresh, ago(-599))).toBe(true);
    expect(isCodeUsable(fresh, ago(-600))).toBe(false);
  });

  it('5번 틀리면 무효', () => {
    expect(isCodeUsable({ ...fresh, attempts: 4 }, NOW)).toBe(true);
    expect(isCodeUsable({ ...fresh, attempts: 5 }, NOW)).toBe(false);
  });

  it('쓴 번호는 무효', () => {
    expect(isCodeUsable({ ...fresh, consumedAt: NOW }, NOW)).toBe(false);
  });
});

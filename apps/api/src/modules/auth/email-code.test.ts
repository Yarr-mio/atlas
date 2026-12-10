import { describe, expect, it } from 'vitest';
import {
  emailCodeMatches,
  hashEmailCode,
  newEmailCode,
} from '@/modules/auth/email-code.ts';

describe('인증번호 (AC-9)', () => {
  it('6자리 숫자다', () => {
    for (let i = 0; i < 100; i += 1) {
      expect(newEmailCode()).toMatch(/^\d{6}$/);
    }
  });

  it('번호 그대로가 아니라 해시만 둔다', () => {
    const hash = hashEmailCode('a@example.com', '012345');
    expect(hash).not.toContain('012345');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('같은 번호라도 주소가 다르면 맞지 않는다', () => {
    const hash = hashEmailCode('a@example.com', '012345');
    expect(emailCodeMatches('a@example.com', '012345', hash)).toBe(true);
    expect(emailCodeMatches('a@example.com', '012346', hash)).toBe(false);
    expect(emailCodeMatches('b@example.com', '012345', hash)).toBe(false);
  });
});

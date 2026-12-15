import { randomInt, timingSafeEqual } from 'node:crypto';
import { EmailCodePolicy } from '@polaris/schema';
import { sha256Hex } from '@/common/crypto/token.ts';

const DECIMAL = 10;
const CODE_SPACE = DECIMAL ** EmailCodePolicy.length;
const PAD = '0';

/** 6자리 숫자 인증번호 (앞자리 0 포함) */
export function newEmailCode(): string {
  return String(randomInt(CODE_SPACE)).padStart(EmailCodePolicy.length, PAD);
}

/** DB에는 해시만 둔다. 같은 번호라도 주소마다 해시가 다르도록 주소를 섞는다 */
export function hashEmailCode(email: string, code: string): string {
  // 리뷰(2026-12-17): sha256 hex를 common/crypto/token의 sha256Hex로 바꿨다
  return sha256Hex(`${email}:${code}`);
}

export function emailCodeMatches(
  email: string,
  code: string,
  codeHash: string,
): boolean {
  const actual = Buffer.from(hashEmailCode(email, code), 'hex');
  const expected = Buffer.from(codeHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

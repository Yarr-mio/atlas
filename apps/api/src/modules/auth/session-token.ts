import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

/** 쿠키에 싣는 무작위 세션 값 */
export function newSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/** DB에는 해시만 둔다 (S-1) */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

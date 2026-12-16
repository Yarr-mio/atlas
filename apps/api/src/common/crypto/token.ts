import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

/** 쿠키 · 링크에 싣는 무작위 값. DB에는 sha256Hex만 둔다 (S-1 · AC-7) */
export function newRandomToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

export function sha256Hex(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

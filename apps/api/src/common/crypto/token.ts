import { createHash, randomBytes } from 'node:crypto';

// 리뷰(2026-12-17): 세션 · 초대 토큰 만들기(같은 본문 2벌)와 sha256 hex(세션 · 초대 · 인증번호 · 항목 해시 · 파일 검사 5벌)를 모았다
const TOKEN_BYTES = 32;

/** 쿠키 · 링크에 싣는 무작위 값. DB에는 sha256Hex만 둔다 (S-1 · AC-7) */
export function newRandomToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

export function sha256Hex(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

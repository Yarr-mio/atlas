import { sha256Hex } from '@/common/crypto/token.ts';

/** 정규화한 항목 JSON의 sha256(저장 S-3 · L3: 같은 내용이면 같은 해시) */
export function contentHash(canonicalContent: string): string {
  // 리뷰(2026-12-17): sha256 hex를 common/crypto/token의 sha256Hex로 바꿨다
  return sha256Hex(canonicalContent);
}

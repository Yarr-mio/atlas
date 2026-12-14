import { createHash } from 'node:crypto';

/** 정규화한 항목 JSON의 sha256(저장 S-3 · L3: 같은 내용이면 같은 해시) */
export function contentHash(canonicalContent: string): string {
  return createHash('sha256').update(canonicalContent).digest('hex');
}

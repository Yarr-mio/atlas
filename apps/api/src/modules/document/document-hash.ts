import { canonicalJson } from '@polaris/doc-model';
import type { DocumentContent } from '@polaris/schema';
import { contentHash } from '@/modules/projection/content-hash.ts';

/** 문서 전체 내용 해시(저장 L3 변경 중 판정): 정규화한 JSON이라 같은 내용이면 칸 순서와 상관없이 같다 */
export function documentHash(content: DocumentContent): string {
  return contentHash(canonicalJson(content));
}

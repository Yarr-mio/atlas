import type { PlanningKind } from '@polaris/schema';
import { documentHash } from '@/modules/document/document-hash.ts';
import { stateContent } from '@/modules/version/state-content.ts';

export interface SavedContent {
  state: Uint8Array<ArrayBuffer>;
  contentHash: string | null;
}

/** 저장된 내용의 해시. 해시 칸이 생기기 전 저장돼 비어 있으면 상태에서 만든다 */
export function savedContentHash(
  saved: SavedContent,
  kind: PlanningKind,
): string {
  return saved.contentHash ?? documentHash(stateContent(saved.state, kind));
}

import { checkDocument } from '@polaris/doc-model';
import type { PlanningKind } from '@polaris/schema';
import * as Y from 'yjs';
import { documentHash } from '@/modules/document/document-hash.ts';

const UNREADABLE_STATE = '저장된 문서 내용을 읽을 수 없습니다';

export interface SavedContent {
  state: Uint8Array<ArrayBuffer>;
  contentHash: string | null;
}

function hashOfState(state: Uint8Array, kind: PlanningKind): string {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const check = checkDocument(doc, kind);
  doc.destroy();
  if (!check.ok) {
    throw new Error(UNREADABLE_STATE);
  }
  return documentHash(check.content);
}

/** 저장된 내용의 해시. 해시 칸이 생기기 전 저장돼 비어 있으면 상태에서 만든다 */
export function savedContentHash(
  saved: SavedContent,
  kind: PlanningKind,
): string {
  return saved.contentHash ?? hashOfState(saved.state, kind);
}

import { checkDocument } from '@polaris/doc-model';
import type { DocumentContent, PlanningKind } from '@polaris/schema';
import * as Y from 'yjs';

const UNREADABLE_STATE = '저장된 문서 내용을 읽을 수 없습니다';

/** 저장된 Y.Doc 상태(문서 내용 · 버전 복사본) → 검증한 문서 JSON */
export function stateContent(
  state: Uint8Array,
  kind: PlanningKind,
): DocumentContent {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const check = checkDocument(doc, kind);
  doc.destroy();
  if (!check.ok) {
    throw new Error(UNREADABLE_STATE);
  }
  return check.content;
}

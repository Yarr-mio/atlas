import { checkDocument } from '@polaris/doc-model';
import type { DocumentContent, PlanningKind } from '@polaris/schema';
import * as Y from 'yjs';

const UNREADABLE_STATE = '저장된 문서 내용을 읽을 수 없습니다';

/** 메모리에 있는 문서 → 검증한 문서 JSON. 검증을 통과하지 못하면 null */
export function documentContent(
  doc: Y.Doc,
  kind: PlanningKind,
): DocumentContent | null {
  const check = checkDocument(doc, kind);
  return check.ok ? check.content : null;
}

/** 저장된 Y.Doc 상태(문서 내용 · 버전 복사본) → 검증한 문서 JSON */
export function stateContent(
  state: Uint8Array,
  kind: PlanningKind,
): DocumentContent {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const content = documentContent(doc, kind);
  doc.destroy();
  if (!content) {
    throw new Error(UNREADABLE_STATE);
  }
  return content;
}

/** 지금 구조로 읽을 수 없는 옛 버전이면 null. 태그를 막지 않고 견줄 앞 내용이 없는 것으로 본다 */
export function readableContent(
  state: Uint8Array,
  kind: PlanningKind,
): DocumentContent | null {
  try {
    return stateContent(state, kind);
  } catch {
    return null;
  }
}

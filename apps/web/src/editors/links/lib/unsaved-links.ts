import { onDocumentSaved } from '@/shared/realtime/document-saves';

/** 이 탭에서 연결을 바꿨지만 아직 저장 알림을 받지 못한 문서 → 그 알림 듣기를 멈추는 함수 */
const unsaved = new Map<string, () => void>();

/**
 * 그 문서에서 바꾼 연결이 아직 서버 투영본에 없다고 적는다(POL-13). 서버는 편집을 모아 저장 · 투영하고
 * 그 문서의 저장 알림(SSE projection)을 보내므로, 알림이 오면 지운다
 */
export function markLinksUnsaved(documentId: string): void {
  if (unsaved.has(documentId)) {
    return;
  }
  const stop = onDocumentSaved(documentId, () => {
    stop();
    unsaved.delete(documentId);
  });
  unsaved.set(documentId, stop);
}

/** 이 탭에서 바꾼 연결 중 아직 투영되지 않은 것이 있는지. 있으면 서버의 들어온 연결 수가 최신인지 모른다 */
export function hasUnsavedLinks(): boolean {
  return unsaved.size > 0;
}

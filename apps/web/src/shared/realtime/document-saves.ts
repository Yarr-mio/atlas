type SaveListener = () => void;

const listeners = new Map<string, Set<SaveListener>>();

/** 문서 하나가 서버에 저장됐다는 알림(SSE projection)을 듣는다. 돌려준 함수는 듣기를 멈춘다 */
export function onDocumentSaved(
  documentId: string,
  listener: SaveListener,
): () => void {
  const set = listeners.get(documentId) ?? new Set<SaveListener>();
  set.add(listener);
  listeners.set(documentId, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) {
      listeners.delete(documentId);
    }
  };
}

export function notifyDocumentSaved(documentId: string): void {
  for (const listener of listeners.get(documentId) ?? []) {
    listener();
  }
}

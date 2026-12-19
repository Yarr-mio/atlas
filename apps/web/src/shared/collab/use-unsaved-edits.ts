import { useEffect, useState } from 'react';
import type * as Y from 'yjs';
import { onDocumentSaved } from '@/shared/realtime/document-saves';

/**
 * 이 화면에서 고친 내용이 아직 서버에 저장되지 않았는지. 서버는 받은 편집을 잠시 모아 저장하므로(저장 지연),
 * 내 편집이 생기면 켜지고 그 문서의 저장 알림(SSE projection)이 오면 꺼진다
 */
export function useUnsavedEdits(doc: Y.Doc, documentId: string): boolean {
  const [unsaved, setUnsaved] = useState(false);
  useEffect(() => {
    const onUpdate = (
      _update: Uint8Array,
      _origin: unknown,
      _doc: Y.Doc,
      transaction: Y.Transaction,
    ) => {
      if (transaction.local) {
        setUnsaved(true);
      }
    };
    doc.on('update', onUpdate);
    const stop = onDocumentSaved(documentId, () => setUnsaved(false));
    return () => {
      doc.off('update', onUpdate);
      stop();
    };
  }, [doc, documentId]);
  return unsaved;
}

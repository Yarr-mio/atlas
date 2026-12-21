import { preserveQaTcRejectedSnapshot } from '@polaris/doc-model';
import { QA_TC_COLLAB_PREFIX, qaTcRejectedUploadPath } from '@polaris/schema';
import type { HocuspocusProvider } from '@hocuspocus/provider';
import type * as Y from 'yjs';
import { API_BASE } from '@/shared/api-client';

function base64(state: Uint8Array): string {
  let binary = '';
  for (const byte of state) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** TC 문서에서 복구 전 로컬 상태를 일반 동기화와 분리해 업로드 */
export function attachQaTcRejectedUpload(
  doc: Y.Doc,
  documentId: string,
  provider: () => HocuspocusProvider | null,
  apiBase = API_BASE,
): () => void {
  if (!documentId.startsWith(QA_TC_COLLAB_PREFIX)) {
    return () => undefined;
  }
  const qaCaseId = documentId.slice(QA_TC_COLLAB_PREFIX.length);
  return preserveQaTcRejectedSnapshot(doc, {
    isRemote: (origin) => origin !== null && origin === provider(),
    upload: async (state) => {
      const response = await fetch(
        `${apiBase}${qaTcRejectedUploadPath(qaCaseId)}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ state: base64(state) }),
        },
      );
      if (!response.ok) {
        throw new Error('거절 변경 업로드 실패');
      }
    },
  });
}

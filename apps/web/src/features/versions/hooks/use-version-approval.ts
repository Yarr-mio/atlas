import { useCallback } from 'react';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

/** 승인(CD-32) · 승인 취소(CD-33). 성공하면 목록 · 머리 배지를 다시 읽고 onDone을 부른다 */
export function useVersionApproval(
  documentId: string,
  versionId: string,
  onDone: () => void,
) {
  const ref = useDocumentRef(documentId);
  const invalidate = useInvalidate();
  const done = useCallback(() => {
    invalidate(wsKeys.versions(ref.ws, documentId));
    onDone();
  }, [invalidate, ref.ws, documentId, onDone]);
  const action = useAction(done);
  return {
    busy: action.busy,
    message: action.message,
    approve: () => void action.run(() => versionApi.approve(ref, versionId)),
    revoke: (reason: string) =>
      void action.run(() =>
        versionApi.revokeApproval(ref, versionId, { reason }),
      ),
  };
}

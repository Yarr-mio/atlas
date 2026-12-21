import type { RestoreVersionInput } from '@polaris/schema';
import { useCallback } from 'react';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

/** 버전 복원(CD-16). 성공하면 머리 표시 · 목록을 바로 다시 읽고 onDone을 부른다 */
export function useRestoreVersion(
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
  const submit = (input: RestoreVersionInput) =>
    void action.run(() => versionApi.restore(ref, versionId, input));
  return { busy: action.busy, message: action.message, submit };
}

import type { UpdateVersionNoteInput } from '@polaris/schema';
import { useCallback } from 'react';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

/** 변경 노트 수정(CD-26). 성공하면 목록을 다시 읽고 onDone을 부른다 */
export function useEditNote(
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
  const submit = (input: UpdateVersionNoteInput) =>
    void action.run(() => versionApi.editNote(ref, versionId, input));
  return { busy: action.busy, message: action.message, submit };
}

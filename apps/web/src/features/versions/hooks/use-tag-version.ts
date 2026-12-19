import type { CreateVersionTagInput } from '@polaris/schema';
import { useCallback } from 'react';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

/** 태그 달기(CD-15). 성공하면 머리 표시 · 목록을 바로 다시 읽고 onDone을 부른다 */
export function useTagVersion(documentId: string, onDone: () => void) {
  const ref = useDocumentRef(documentId);
  const invalidate = useInvalidate();
  const done = useCallback(() => {
    invalidate(wsKeys.versions(ref.ws, documentId));
    onDone();
  }, [invalidate, ref.ws, documentId, onDone]);
  const action = useAction(done);
  const submit = (input: CreateVersionTagInput) =>
    void action.run(() => versionApi.tag(ref, input));
  return { busy: action.busy, message: action.message, submit };
}

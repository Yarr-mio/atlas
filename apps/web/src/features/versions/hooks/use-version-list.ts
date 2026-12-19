import { useQuery } from '@tanstack/react-query';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';

/** 버전 목록(C13). 키가 버전 상태 키 아래라 같은 SSE · 쓰기 무효화로 함께 다시 읽는다 */
export function useVersionList(documentId: string) {
  const ref = useDocumentRef(documentId);
  return useQuery({
    queryKey: wsKeys.versionList(ref.ws, documentId),
    queryFn: () => versionApi.list(ref),
  });
}

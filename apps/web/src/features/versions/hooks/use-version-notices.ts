import { useQuery } from '@tanstack/react-query';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';

/** 버전 하나의 알림 응답(C13-2). 키가 버전 키 아래라 남이 응답하면 SSE로 확인 n/m과 함께 바뀐다 */
export function useVersionNotices(documentId: string, versionId: string) {
  const ref = useDocumentRef(documentId);
  return useQuery({
    queryKey: [...wsKeys.versions(ref.ws, documentId), 'notices', versionId],
    queryFn: () => versionApi.notices(ref, versionId),
  });
}

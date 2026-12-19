import type { VersionCompareQuery } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';

/** 버전 비교(C15-2). 키가 버전 키 아래라 저장 · 태그 SSE 무효화로 "지금" 쪽도 다시 읽는다 */
export function useVersionCompare(
  documentId: string,
  query: VersionCompareQuery,
) {
  const ref = useDocumentRef(documentId);
  return useQuery({
    queryKey: wsKeys.versionCompare(ref.ws, documentId, query.from, query.to),
    queryFn: () => versionApi.compare(ref, query),
  });
}

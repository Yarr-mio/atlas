import type { VersionStatus } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { versionApi } from '@/features/versions/api/version-api';
import { useDocumentRef } from '@/features/versions/hooks/use-document-ref';
import { wsKeys } from '@/shared/query/keys';

/** 문서 머리의 버전 상태. 태그 달기 · 노트 수정(document_version)과 저장(projection) SSE가 다시 읽게 한다 */
export function useVersionStatus(
  documentId: string,
): VersionStatus | undefined {
  const ref = useDocumentRef(documentId);
  const { data } = useQuery({
    queryKey: wsKeys.versions(ref.ws, documentId),
    queryFn: () => versionApi.status(ref),
  });
  return data;
}

import type { VersionStatus } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { versionApi } from '@/features/planning-document/api/version-api';
import { wsKeys } from '@/shared/query/keys';

/** 문서 머리의 버전 상태. 태그 달기(document_version)와 저장(projection) SSE가 다시 읽게 한다 */
export function useVersionStatus(
  documentId: string,
): VersionStatus | undefined {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const { data } = useQuery({
    queryKey: wsKeys.versions(ws, documentId),
    queryFn: () => versionApi.status(ws, projectKey, documentId),
  });
  return data;
}

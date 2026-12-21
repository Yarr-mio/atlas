import { skipToken, useQuery } from '@tanstack/react-query';
import { qaCaseApi } from '@/features/qa/api/api';
import { wsKeys } from '@/shared/query/keys';

/** 프로젝트의 QA 건 목록. 키는 SSE 무효화와 같게 프로젝트 id를 쓴다 */
export function useQaCases(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
) {
  return useQuery({
    queryKey: wsKeys.qaCases(ws, projectId ?? ''),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaCaseApi.list(ws, projectKey),
  });
}

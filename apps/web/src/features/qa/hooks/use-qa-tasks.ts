import { skipToken, useQuery } from '@tanstack/react-query';
import { qaTaskApi } from '@/features/qa/api/tasks';
import { wsKeys } from '@/shared/query/keys';

/** 로그인한 사람의 남은 할 일, 화면을 열 때마다 다시 조회 */
export function useQaTasks(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
) {
  return useQuery({
    queryKey: wsKeys.qaTasks(ws, projectId ?? ''),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaTaskApi.list(ws, projectKey),
  });
}

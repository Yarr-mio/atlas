import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { historyApi } from '@/features/dev-docs/history/api/api';
import { wsKeys } from '@/shared/query/keys';

/** 이력 탭을 연 동안만 읽는다. 저장 SSE(dev_doc_history)가 다시 읽게 한다 */
export function useDevDocHistory(
  ws: string,
  projectKey: string,
  devDocId: string,
) {
  return useQuery({
    queryKey: wsKeys.devDocHistory(ws, projectKey, devDocId),
    queryFn: () => historyApi.list(ws, projectKey, devDocId),
  });
}

/** 바로 반영된 에이전트 변경을 역연산으로 되돌린다(D02) */
export function useRevertDevDocChange(
  ws: string,
  projectKey: string,
  devDocId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changeId: string) =>
      historyApi.revert(ws, projectKey, devDocId, changeId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: wsKeys.devDocHistory(ws, projectKey, devDocId),
      }),
  });
}

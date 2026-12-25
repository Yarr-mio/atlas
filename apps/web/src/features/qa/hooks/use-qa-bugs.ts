import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { CreateQaBugInput, QaBugListQuery } from '@polaris/schema';
import { qaBugApi } from '@/features/qa/api/bugs';
import { wsKeys } from '@/shared/query/keys';

/** 조건별 목록 캐시 키 */
export function qaBugsKey(
  ws: string,
  projectId: string,
  query: QaBugListQuery,
) {
  return [...wsKeys.qaBugs(ws, projectId), query] as const;
}

export function useQaBugs(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  query: QaBugListQuery,
) {
  return useQuery({
    queryKey: qaBugsKey(ws, projectId ?? '', query),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaBugApi.list(ws, projectKey, query),
  });
}

/** 작성 창에 채울 초안, 닫으면 캐시를 비워 열 때마다 새로 조회 */
export function useQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  bugId: string | undefined,
) {
  return useQuery({
    queryKey: [...wsKeys.qaBugs(ws, projectId ?? ''), bugId ?? ''] as const,
    queryFn:
      projectId === undefined || bugId === undefined
        ? skipToken
        : () => qaBugApi.get(ws, projectKey, bugId),
    gcTime: 0,
  });
}

export function useSaveQaBug(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { bugId?: string; body: CreateQaBugInput }) =>
      input.bugId
        ? qaBugApi.update(ws, projectKey, input.bugId, input.body)
        : qaBugApi.create(ws, projectKey, input.body),
    onSuccess: async () => {
      if (projectId) {
        await client.invalidateQueries({
          queryKey: wsKeys.qaBugs(ws, projectId),
        });
      }
    },
  });
}

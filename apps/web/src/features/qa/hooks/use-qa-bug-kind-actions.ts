import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SupplementQaBugInput } from '@polaris/schema';
import { qaBugApi } from '@/features/qa/api/bugs';
import { ApiError, HttpStatus } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';

export interface QaBugScope {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  bugId: string;
}

/** 재현 정보 보완과 재제출, 상태 충돌이면 상세를 다시 불러옴 */
export function useQaBugKindActions(scope: QaBugScope) {
  const { ws, projectKey, projectId, bugId } = scope;
  const client = useQueryClient();
  const refresh = async () => {
    if (projectId) {
      await client.invalidateQueries({
        queryKey: wsKeys.qaBugs(ws, projectId),
      });
    }
  };
  const settle = {
    onSuccess: refresh,
    onError: async (error: unknown) => {
      if (error instanceof ApiError && error.status === HttpStatus.Conflict) {
        await refresh();
      }
    },
  };
  const supplement = useMutation({
    mutationFn: (input: SupplementQaBugInput) =>
      qaBugApi.supplement(ws, projectKey, bugId, input),
    ...settle,
  });
  const resubmit = useMutation({
    mutationFn: () => qaBugApi.resubmit(ws, projectKey, bugId),
    ...settle,
  });
  return { supplement, resubmit };
}

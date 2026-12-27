import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { SupplementQaBugInput, TriageQaBugInput } from '@polaris/schema';
import { qaBugApi } from '@/features/qa/api/bugs';
import { ApiError, HttpStatus } from '@/shared/api-client';
import { wsKeys } from '@/shared/query/keys';

export interface QaBugScope {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  bugId: string;
}

/** 저장 뒤와 상태 충돌 때 상세를 다시 불러옴 */
function useBugSettle({ ws, projectId }: QaBugScope) {
  const client = useQueryClient();
  const refresh = async () => {
    if (projectId) {
      await client.invalidateQueries({
        queryKey: wsKeys.qaBugs(ws, projectId),
      });
    }
  };
  return {
    onSuccess: refresh,
    onError: async (error: unknown) => {
      if (error instanceof ApiError && error.status === HttpStatus.Conflict) {
        await refresh();
      }
    },
  };
}

/** 심각도와 담당 파트 수정 */
export function useTriageQaBug(scope: QaBugScope) {
  const { ws, projectKey, bugId } = scope;
  const settle = useBugSettle(scope);
  return useMutation({
    mutationFn: (input: TriageQaBugInput) =>
      qaBugApi.triage(ws, projectKey, bugId, input),
    ...settle,
  });
}

/** 재현 정보 보완과 재제출 */
export function useQaBugKindActions(scope: QaBugScope) {
  const { ws, projectKey, bugId } = scope;
  const settle = useBugSettle(scope);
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

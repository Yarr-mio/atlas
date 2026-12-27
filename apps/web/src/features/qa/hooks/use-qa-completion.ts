import { skipToken, useMutation, useQuery } from '@tanstack/react-query';
import { qaCompletionApi } from '@/features/qa/api/completion';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** TC 공동 편집 저장은 SSE가 없어 화면을 열어 둔 동안만 주기적으로 조회 */
const REFETCH_MS = 3000;

export interface QaCompletionScope {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  qaCaseId: string;
}

/** 완료 조건과 기록, QA 건 키 아래라 qa_case와 qa_bug 이벤트로도 다시 읽힘 */
export function useQaCompletion({
  ws,
  projectKey,
  projectId,
  qaCaseId,
}: QaCompletionScope) {
  return useQuery({
    queryKey: [...wsKeys.qaCase(ws, projectId ?? '', qaCaseId), 'completion'],
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaCompletionApi.get(ws, projectKey, qaCaseId),
    refetchInterval: REFETCH_MS,
  });
}

/** 완료 요청, 확인, 되돌리기, 끝나면 목록과 상세를 다시 읽음 */
export function useQaCompletionActions({
  ws,
  projectKey,
  projectId,
  qaCaseId,
}: QaCompletionScope) {
  const invalidate = useInvalidate();
  /** 다른 사람이 먼저 처리해 실패해도 최신 상태를 보여 줌 */
  const onSettled = () => {
    if (projectId !== undefined) {
      invalidate(wsKeys.qaCases(ws, projectId));
    }
  };
  return {
    request: useMutation({
      mutationFn: (memo: string) =>
        qaCompletionApi.request(ws, projectKey, qaCaseId, { memo }),
      onSettled,
    }),
    confirm: useMutation({
      mutationFn: () => qaCompletionApi.confirm(ws, projectKey, qaCaseId),
      onSettled,
    }),
    returnToTest: useMutation({
      mutationFn: (memo: string) =>
        qaCompletionApi.returnToTest(ws, projectKey, qaCaseId, { memo }),
      onSettled,
    }),
  };
}

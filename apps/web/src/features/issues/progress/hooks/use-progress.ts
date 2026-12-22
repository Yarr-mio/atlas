import type { PostStatusUpdateInput } from '@polaris/schema';
import { useMutation, useQuery } from '@tanstack/react-query';
import { progressApi } from '@/features/issues/progress/api/api';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

export interface IssueRef {
  ws: string;
  projectKey: string;
  number: number;
}

/** 진행 기록 타임라인(오래된 것부터). SSE issue가 다시 읽게 한다 */
export function useStatusUpdates({ ws, projectKey, number }: IssueRef) {
  return useQuery({
    queryKey: wsKeys.issueUpdates(ws, projectKey, number),
    queryFn: () => progressApi.list(ws, projectKey, number),
  });
}

/** 기록 · 점유 · 상태를 한 번에 바꾼다. 결과의 otherClaim으로 "○○님이 작업 중"을 알린다 */
export function usePostStatusUpdate({ ws, projectKey, number }: IssueRef) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: PostStatusUpdateInput) =>
      progressApi.post(ws, projectKey, number, input),
    onSuccess: () => invalidate(wsKeys.issues(ws)),
  });
}

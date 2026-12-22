import type { PostStatusUpdateInput } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { progressApi } from '@/features/issues/progress/api/api';
import type { IssueTarget } from '@/features/issues/lib/links';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/** 기록 · 점유 · 상태를 한 번에 바꾼다. 이슈 · 타임라인을 다시 읽게 하고, 결과의 otherClaim으로 "○○님이 작업 중"을 알린다 */
export function usePostStatusUpdate(target: IssueTarget) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: PostStatusUpdateInput) =>
      progressApi.post(target, input),
    onSuccess: () => invalidate(wsKeys.issues(target.ws)),
  });
}

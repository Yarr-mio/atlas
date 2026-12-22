import { useMutation } from '@tanstack/react-query';
import { detailApi } from '@/features/issues/detail/api/detail-api';
import { timelineKey } from '@/features/issues/detail/timeline/hooks/use-issue-timeline';
import type { IssueTarget } from '@/features/issues/lib/links';
import { useInvalidate } from '@/shared/query/query-client';

/** 이슈 댓글 쓰기 · 고치기 · 지우기. 끝나면 타임라인을 다시 읽는다 */
export function useIssueComments(target: IssueTarget) {
  const invalidate = useInvalidate();
  const onSettled = () => invalidate(timelineKey(target));
  const add = useMutation({
    mutationFn: (body: string) => detailApi.addComment(target, body),
    onSettled,
  });
  const edit = useMutation({
    mutationFn: ({ entryId, body }: { entryId: string; body: string }) =>
      detailApi.editComment(target, entryId, body),
    onSettled,
  });
  const remove = useMutation({
    mutationFn: (entryId: string) => detailApi.removeComment(target, entryId),
    onSettled,
  });
  return { add, edit, remove };
}

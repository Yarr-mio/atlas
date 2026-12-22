import type { IssueLinkTargetInput } from '@polaris/schema';
import { useMutation, useQuery } from '@tanstack/react-query';
import { detailApi } from '@/features/issues/detail/api/detail-api';
import type { IssueTarget } from '@/features/issues/lib/links';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

const LINKS = 'links';

/** 이슈 쿼리 아래(SSE issue가 무효화) */
export function linksKey({ ws, projectKey, number }: IssueTarget) {
  return [...wsKeys.issues(ws), projectKey, LINKS, number] as const;
}

export function useIssueLinks(target: IssueTarget) {
  return useQuery({
    queryKey: linksKey(target),
    queryFn: () => detailApi.links(target),
  });
}

/** 잇기 · 떼기. 끝나면 연결 목록을 다시 읽는다 */
export function useIssueLinkEdits(target: IssueTarget) {
  const invalidate = useInvalidate();
  const onSettled = () => invalidate(linksKey(target));
  const add = useMutation({
    mutationFn: (link: IssueLinkTargetInput) =>
      detailApi.addLink(target, { target: link }),
    onSettled,
  });
  const remove = useMutation({
    mutationFn: (linkId: string) => detailApi.removeLink(target, linkId),
    onSettled,
  });
  return { add, remove };
}

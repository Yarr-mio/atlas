import { useInfiniteQuery } from '@tanstack/react-query';
import type { IssueSort } from '@/features/issues/board/contract';
import type { IssueTarget } from '@/features/issues/board/hooks/use-issue-board';
import {
  type IssueFilter,
  issueQuery,
} from '@/features/issues/filters/lib/issue-filter';
import { listApi } from '@/features/issues/list/api/api';
import { wsKeys } from '@/shared/query/keys';

/** 목록: 커서로 한 쪽씩 더 불러온다 */
export function useIssueList(
  { ws, projectKey }: IssueTarget,
  filter: IssueFilter,
  sort: IssueSort,
) {
  const query = issueQuery(filter, { sort });
  return useInfiniteQuery({
    queryKey: wsKeys.issueList(ws, projectKey, query),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      listApi.list(
        ws,
        projectKey,
        issueQuery(filter, { sort, cursor: pageParam ?? undefined }),
      ),
    getNextPageParam: (page) => page.nextCursor,
  });
}

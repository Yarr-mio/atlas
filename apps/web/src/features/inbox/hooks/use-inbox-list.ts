import type { InboxTab } from '@polaris/schema';
import { useInfiniteQuery } from '@tanstack/react-query';
import { inboxApi } from '@/features/inbox/api/inbox-api';
import type { InboxItem } from '@/features/inbox/lib/plan-change-contract';
import { wsKeys } from '@/shared/query/keys';

export interface InboxListState {
  items: InboxItem[];
  loading: boolean;
  failed: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
}

/** 탭 하나의 목록. 더 보기는 nextCursor로 이어 읽는다(R-3) */
export function useInboxList(ws: string, tab: InboxTab): InboxListState {
  const query = useInfiniteQuery({
    queryKey: wsKeys.inboxList(ws, tab),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => inboxApi.list(ws, tab, pageParam),
    getNextPageParam: (last) => last.nextCursor,
  });
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    loading: query.isPending,
    failed: query.isError,
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
  };
}

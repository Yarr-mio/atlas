import type { InboxItem, InboxTab } from '@polaris/schema';
import { useInfiniteQuery } from '@tanstack/react-query';
import { inboxApi } from '@/features/inbox/api/inbox-api';
import { wsKeys } from '@/shared/query/keys';

export interface InboxListState {
  items: InboxItem[];
  loading: boolean;
  /** 보여 줄 목록이 없다. 받은 목록이 있으면 다시 읽기에 실패해도 그대로 보인다 */
  failed: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  loadMoreFailed: boolean;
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
    failed: query.isLoadingError,
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMoreFailed: query.isFetchNextPageError,
    loadMore: () => void query.fetchNextPage(),
  };
}

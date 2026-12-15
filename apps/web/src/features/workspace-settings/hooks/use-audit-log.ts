import type { AuditEntry, AuditList } from '@polaris/schema';
import { useInfiniteQuery } from '@tanstack/react-query';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import {
  type AuditFilter,
  auditLogSearch,
  type AuditLogSearch,
} from '@/features/workspace-settings/lib/audit-filter';
import { wsKeys } from '@/shared/query/keys';

/** 더 보기는 첫 쪽을 읽은 쿼리에 커서만 붙인다 */
interface NextPage {
  search: AuditLogSearch;
  cursor: string;
}

interface AuditPage extends AuditList {
  search: AuditLogSearch;
}

export interface AuditLog {
  items: AuditEntry[];
  hasMore: boolean;
  loadingMore: boolean;
  failed: boolean;
  loadMore: () => void;
}

/** F07 목록: 필터가 바뀌면 첫 쪽부터, 더 보기는 nextCursor로 이어 읽는다 (R-3) */
export function useAuditLog(ws: string, filter: AuditFilter): AuditLog {
  const query = useInfiniteQuery({
    queryKey: wsKeys.auditList(ws, filter),
    initialPageParam: null as NextPage | null,
    queryFn: async ({ pageParam }): Promise<AuditPage> => {
      const search = pageParam?.search ?? auditLogSearch(filter, new Date());
      const page = await workspaceApi.auditLogs(
        ws,
        pageParam ? { ...search, cursor: pageParam.cursor } : search,
      );
      return { ...page, search };
    },
    getNextPageParam: (last): NextPage | null =>
      last.nextCursor === null
        ? null
        : { search: last.search, cursor: last.nextCursor },
  });

  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    failed: query.isError,
    loadMore: () => void query.fetchNextPage(),
  };
}

import type { AuditEntry } from '@polaris/schema';
import { useCallback, useEffect, useState } from 'react';
import { workspaceApi } from '@/features/workspace-settings/api';
import {
  type AuditFilter,
  auditLogSearch,
  type AuditLogSearch,
} from '@/features/workspace-settings/audit-filter';

interface AuditPages {
  /** 이 목록을 읽은 쿼리. 더 보기는 같은 쿼리에 커서만 붙인다 */
  search: AuditLogSearch | null;
  items: AuditEntry[];
  nextCursor: string | null;
}

const NO_PAGES: AuditPages = { search: null, items: [], nextCursor: null };

export interface AuditLog {
  items: AuditEntry[];
  hasMore: boolean;
  loadingMore: boolean;
  failed: boolean;
  loadMore: () => void;
}

/** F07 목록: 필터가 바뀌면 첫 쪽부터, 더 보기는 nextCursor로 이어 읽는다 (R-3) */
export function useAuditLog(ws: string, filter: AuditFilter): AuditLog {
  const [pages, setPages] = useState<AuditPages>(NO_PAGES);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const search = auditLogSearch(filter, new Date());
    workspaceApi.auditLogs(ws, search).then(
      (page) => {
        if (active) {
          setPages({ search, ...page });
          setFailed(false);
        }
      },
      () => {
        if (active) {
          setFailed(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [ws, filter]);

  const { search, nextCursor } = pages;
  const loadMore = useCallback(() => {
    if (search === null || nextCursor === null) {
      return;
    }
    setLoadingMore(true);
    workspaceApi
      .auditLogs(ws, { ...search, cursor: nextCursor })
      .then((page) => {
        setFailed(false);
        setPages((current) =>
          current.search === search
            ? {
                search,
                items: [...current.items, ...page.items],
                nextCursor: page.nextCursor,
              }
            : current,
        );
      })
      .catch(() => setFailed(true))
      .finally(() => setLoadingMore(false));
  }, [ws, search, nextCursor]);

  return {
    items: pages.items,
    hasMore: nextCursor !== null,
    loadingMore,
    failed,
    loadMore,
  };
}

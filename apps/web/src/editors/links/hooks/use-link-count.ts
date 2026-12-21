import { selectLinks, traceLinksFrom } from '@polaris/doc-model';
import { QueryClientContext } from '@tanstack/react-query';
import { useCallback, useContext } from 'react';
import type * as Y from 'yjs';
import {
  fetchIncoming,
  incomingQueryKey,
} from '@/editors/links/hooks/use-incoming-links';
import { useLinkScope } from '@/editors/links/hooks/link-scope';
import { targetKey } from '@/editors/links/lib/link-rows';
import { hasUnsavedLinks } from '@/editors/links/lib/unsaved-links';

/**
 * 항목들을 지우면 끊길 연결 수(POL-13): 그 항목에서 나간 연결(이 문서) + 다른 살아 있는 항목에서 들어온 연결(서버 투영본).
 * 같은 두 항목 사이 양쪽 연결은 하나로 센다. 문서 화면 밖(연결 범위 · 쿼리 클라이언트 없음)이면 나간 연결만 센다.
 * 들어온 연결을 확인하지 못하거나 투영본이 최신인지 모르면(이 탭에서 바꾼 연결이 아직 투영 전) null(모른다)
 */
export function useLinkCount(
  doc: Y.Doc,
): (itemIds: readonly string[]) => Promise<number | null> {
  const scope = useLinkScope();
  const client = useContext(QueryClientContext);
  return useCallback(
    async (itemIds) => {
      const links = selectLinks(doc);
      const pairs = new Set<string>();
      for (const id of itemIds) {
        for (const link of traceLinksFrom(links, id)) {
          pairs.add(`${id}>${targetKey(link.targetDocument, link.targetItem)}`);
        }
      }
      if (scope && client && itemIds.length > 0) {
        if (hasUnsavedLinks()) {
          return null;
        }
        const incoming = await client
          .fetchQuery({
            queryKey: incomingQueryKey(scope, itemIds),
            queryFn: () => fetchIncoming(scope, itemIds),
            staleTime: 0,
          })
          .catch(() => null);
        if (!incoming) {
          return null;
        }
        for (const { target, source } of incoming.filter(
          (link) => !link.source.deleted,
        )) {
          pairs.add(
            `${target.itemKey}>${targetKey(source.documentId, source.itemKey)}`,
          );
        }
      }
      return pairs.size;
    },
    [doc, scope, client],
  );
}

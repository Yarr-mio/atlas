import { devDocIdOf, selectLinks, traceLinksFrom } from '@polaris/doc-model';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import { linkTargetApi } from '@/editors/links/api/link-target-api';
import { useContractDocs } from '@/editors/links/dev/hooks/use-contract-docs';
import { isContractLink } from '@/editors/links/dev/lib/contract-rows';
import type { LinkProject, LinkScope } from '@/editors/links/hooks/link-scope';
import {
  linkRows,
  LinkRowState,
  type LinkRowView,
} from '@/editors/links/lib/link-rows';
import { useDocSelector } from '@/shared/collab';
import { wsKeys } from '@/shared/query/keys';

const LOOKUP = 'lookup';

/** 연결 쿼리 키 앞부분. projection SSE가 wsKeys.links로 무효화한다 */
export function linkQueryKey(scope: LinkProject) {
  return wsKeys.links(scope.ws, scope.projectId ?? scope.projectKey);
}

/**
 * 그 항목에서 기획 항목으로 나간 연결 목록(TR-1, 개발 문서 · 엔드포인트 · 테이블로 단 것은 editors/links/dev가 보인다).
 * 연결 자체는 출발 문서 Y.Doc에서 바로 읽고(ADR-003, ⌘Z가 곧바로 보인다),
 * 대상 이름 · 코드 · 삭제 여부는 투영본에서 읽는다(대상 문서가 저장된 뒤 projection SSE로 다시 읽는다)
 */
export function useItemLinks(
  doc: Y.Doc,
  source: string,
  scope: LinkScope,
): LinkRowView[] {
  const links = useDocSelector(doc, selectLinks);
  const toItems = useMemo(
    () =>
      traceLinksFrom(links, source).filter((link) => devDocIdOf(link) === null),
    [links, source],
  );
  const contracts = useContractDocs(scope, toItems.length > 0);
  const outgoing = useMemo(
    () => toItems.filter((link) => !isContractLink(link, contracts ?? [])),
    [toItems, contracts],
  );
  const refs = useMemo(
    () =>
      outgoing.map((link) => ({
        documentId: link.targetDocument,
        itemKey: link.targetItem,
      })),
    [outgoing],
  );
  const { ws, projectKey } = scope;
  const { data } = useQuery({
    queryKey: [...linkQueryKey(scope), LOOKUP, refs],
    queryFn:
      refs.length === 0
        ? skipToken
        : async () => (await linkTargetApi.lookup(ws, projectKey, refs)).items,
  });
  return useMemo(
    () =>
      linkRows(
        outgoing,
        refs.length === 0 ? [] : data,
        contracts ? LinkRowState.Deleted : LinkRowState.Loading,
      ),
    [outgoing, refs.length, data, contracts],
  );
}

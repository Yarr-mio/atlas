import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { ContractSourcesState } from '@/editors/links/dev/hooks/contract-sources-context';
import { useContractDocsQuery } from '@/editors/links/dev/hooks/use-contract-docs';
import {
  contractKeys,
  type ContractSources,
  contractSources,
} from '@/editors/links/dev/lib/contract-sources';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import {
  fetchIncoming,
  incomingQueryKey,
} from '@/editors/links/hooks/use-incoming-links';

const NOT_ASKED = [] as const;
const NOTHING: ContractSources = new Map();

/** 그 항목들로 들어온 연결을 한 번에 묻는다. 항목 목록을 받기 전이거나 항목이 없으면 묻지 않는다 */
function useIncomingOf(scope: LinkScope, keys: readonly string[] | undefined) {
  return useQuery({
    queryKey: incomingQueryKey(scope, keys ?? NOT_ASKED),
    queryFn: keys?.length ? () => fetchIncoming(scope, keys) : skipToken,
    select: contractSources,
    placeholderData: keepPreviousData,
  });
}

/**
 * 연결 범위의 공통 문서(API 명세 · ERD)의 엔드포인트 · 테이블을 이은 기획 항목들(D12 · D13). 항목이 몇 개든 문서
 * 하나에 한 번 묻는다. 기획 쪽에서 잇거나 풀면 projection SSE가 다시 읽게 한다
 */
export function useContractSourcesValue(
  scope: LinkScope,
): ContractSourcesState {
  // 프로젝트 id를 받기 전에 물으면 키가 바뀌어 같은 것을 두 번 묻는다
  const docs = useContractDocsQuery(scope, scope.projectId !== null);
  const { documentId } = scope;
  const keys = useMemo(
    () => docs.data && contractKeys(docs.data, documentId),
    [docs.data, documentId],
  );
  const incoming = useIncomingOf(scope, keys);
  const sources = keys?.length === 0 ? NOTHING : incoming.data;
  const { isLoadingError: docsFailed, refetch: reloadDocs } = docs;
  const { isLoadingError: incomingFailed, refetch: reloadIncoming } = incoming;
  return useMemo(
    () => ({
      sources,
      failed: docsFailed || incomingFailed,
      reload: () => void (docsFailed ? reloadDocs() : reloadIncoming()),
    }),
    [sources, docsFailed, incomingFailed, reloadDocs, reloadIncoming],
  );
}

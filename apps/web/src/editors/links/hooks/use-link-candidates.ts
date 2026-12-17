import type { LinkTarget } from '@polaris/schema';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useMemo } from 'react';
import {
  type CandidateQuery,
  linkTargetApi,
} from '@/editors/links/api/link-target-api';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { linkQueryKey } from '@/editors/links/hooks/use-item-links';
import { targetKey } from '@/editors/links/lib/link-rows';

const CANDIDATES = 'candidates';

/**
 * `＋ 연결 추가` 후보(TR-1): 투영된 항목만 서버에서 찾는다. 자기 자신과 이미 연결한 대상은 뺀다.
 * 입력 중에는 앞 결과를 그대로 보여 준다
 */
export function useLinkCandidates(
  scope: LinkScope,
  query: CandidateQuery,
  hidden: ReadonlySet<string>,
): LinkTarget[] | undefined {
  const deferred = useDeferredValue(query);
  const { ws, projectKey } = scope;
  const { data } = useQuery({
    queryKey: [...linkQueryKey(scope), CANDIDATES, deferred],
    queryFn: async () =>
      (await linkTargetApi.search(ws, projectKey, deferred)).items,
    placeholderData: keepPreviousData,
  });
  return useMemo(
    () =>
      data?.filter(
        (target) => !hidden.has(targetKey(target.documentId, target.itemKey)),
      ),
    [data, hidden],
  );
}

import type { LinkTarget } from '@polaris/schema';
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import {
  type CandidateQuery,
  linkTargetApi,
} from '@/editors/links/api/link-target-api';
import type { LinkProject } from '@/editors/links/hooks/link-scope';
import { linkQueryKey } from '@/editors/links/hooks/use-item-links';
import { useDebouncedValue } from '@/shared/use-debounced-value';

const CANDIDATES = 'candidates';
/** 글자마다 부르지 않게 입력이 멈춘 뒤 찾는다 */
const CANDIDATE_DEBOUNCE_MS = 150;

/**
 * `＋ 연결 추가` 후보(TR-1): 투영된 항목만 서버에서 찾는다. 유형은 바로, 검색어는 입력이 멈춘 뒤 따라간다.
 * 입력 중에는 앞 결과를 그대로 보여 준다. kind가 undefined면 찾지 않는다
 */
export function useLinkCandidates(
  project: LinkProject,
  kind: CandidateQuery['kind'] | undefined,
  q: string,
): LinkTarget[] | undefined {
  const settled = useDebouncedValue(q.trim(), CANDIDATE_DEBOUNCE_MS);
  const { ws, projectKey } = project;
  const { data } = useQuery({
    queryKey: [...linkQueryKey(project), CANDIDATES, { kind, q: settled }],
    queryFn:
      kind === undefined
        ? skipToken
        : async () =>
            (await linkTargetApi.search(ws, projectKey, { kind, q: settled }))
              .items,
    placeholderData: keepPreviousData,
  });
  return data;
}

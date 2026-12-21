import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchApi } from '@/features/search/api/api';
import { useDebouncedValue } from '@/features/search/hooks/use-debounced-value';
import { wsKeys } from '@/shared/query/keys';

/** 글자마다 부르지 않게 입력이 멈춘 뒤 검색한다 */
const SEARCH_DEBOUNCE_MS = 150;

/**
 * ⌘K 검색 결과. 빈 검색어면 부르지 않는다. 새 결과가 올 때까지 앞 결과를 둔다.
 * pending: 보이는 결과가 아직 지금 검색어의 것이 아니다(입력 직후 · 받는 중).
 * failed: 지금 검색어의 요청이 실패했다(W08 결정 7: 앞 결과를 두지 않는다)
 */
export function useSearchResults(
  ws: string,
  projectKey: string | undefined,
  query: string,
) {
  const trimmed = query.trim();
  const settled = useDebouncedValue(trimmed, SEARCH_DEBOUNCE_MS);
  const result = useQuery({
    queryKey: [...wsKeys.search(ws), projectKey ?? null, settled],
    queryFn: () => searchApi.search(ws, settled, projectKey),
    enabled: settled !== '',
    placeholderData: keepPreviousData,
  });
  const typing = settled !== trimmed;
  const failed = !typing && result.isError;
  return {
    data: failed ? undefined : result.data,
    pending: !failed && (typing || result.isPlaceholderData),
    failed,
  };
}

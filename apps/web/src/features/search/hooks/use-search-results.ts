import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { searchApi } from '@/features/search/api/api';
import { useDebouncedValue } from '@/features/search/hooks/use-debounced-value';
import { wsKeys } from '@/shared/query/keys';

/** 글자마다 부르지 않게 입력이 멈춘 뒤 검색한다 */
const SEARCH_DEBOUNCE_MS = 150;

/** ⌘K 검색 결과. 빈 검색어면 부르지 않는다. 새 결과가 올 때까지 앞 결과를 둔다 */
export function useSearchResults(
  ws: string,
  projectKey: string | undefined,
  query: string,
) {
  const settled = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);
  return useQuery({
    queryKey: [...wsKeys.search(ws), projectKey ?? null, settled],
    queryFn: () => searchApi.search(ws, settled, projectKey),
    enabled: settled !== '',
    placeholderData: keepPreviousData,
  });
}

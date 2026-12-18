import type { LinkIncoming } from '@polaris/schema';
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';
import { useLinkScope } from '@/editors/links/hooks/link-scope';
import {
  fetchIncoming,
  incomingQueryKey,
} from '@/editors/links/hooks/use-incoming-links';

const NO_SCOPE_KEY = ['incoming', 'no-scope'] as const;
const NONE: readonly LinkIncoming[] = [];

/**
 * 다른 문서에서 이 문서 항목들로 들어온 연결(투영본, 출발이 지워졌으면 deleted). 문서 하나에 한 번 묻고, 다시 읽기는
 * 근거 행과 같다(projection SSE 무효화). 문서 화면 밖 · 받기 전 · 실패하면 빈 목록
 */
export function useDocumentIncoming(
  itemKeys: readonly string[],
): readonly LinkIncoming[] {
  const scope = useLinkScope();
  const { data } = useQuery({
    queryKey: scope ? incomingQueryKey(scope, itemKeys) : NO_SCOPE_KEY,
    queryFn:
      scope && itemKeys.length > 0
        ? () => fetchIncoming(scope, itemKeys)
        : skipToken,
    placeholderData: keepPreviousData,
  });
  return data ?? NONE;
}

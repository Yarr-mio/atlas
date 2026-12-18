import { LINK_TARGET_LOOKUP_MAX, type LinkTarget } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { linkTargetApi } from '@/editors/links/api/link-target-api';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { linkQueryKey } from '@/editors/links/hooks/use-item-links';
import { targetKey } from '@/editors/links/lib/link-rows';

const INCOMING = 'incoming';

/** 그 항목들로 들어온 연결의 쿼리 키. projection SSE가 wsKeys.links로 함께 무효화한다 */
export function incomingQueryKey(
  scope: LinkScope,
  itemKeys: readonly string[],
) {
  return [
    ...linkQueryKey(scope),
    INCOMING,
    scope.documentId,
    itemKeys,
  ] as const;
}

/** 그 항목들로 들어온 연결을 서버 투영본에서 읽는다. 한 번에 물을 수 있는 수를 넘으면 나눠 묻는다 */
export async function fetchIncoming(
  scope: LinkScope,
  itemKeys: readonly string[],
) {
  const items = itemKeys.map((itemKey) => ({
    documentId: scope.documentId,
    itemKey,
  }));
  const batches = Array.from(
    { length: Math.ceil(items.length / LINK_TARGET_LOOKUP_MAX) },
    (_, index) =>
      items.slice(
        index * LINK_TARGET_LOOKUP_MAX,
        (index + 1) * LINK_TARGET_LOOKUP_MAX,
      ),
  );
  const answers = await Promise.all(
    batches.map((batch) =>
      linkTargetApi.incoming(scope.ws, scope.projectKey, batch),
    ),
  );
  return answers.flatMap((answer) => answer.items);
}

/**
 * 다른 항목에서 이 항목으로 들어온 연결의 출발 항목(TR-3 근거 행). 연결은 출발 문서에 있어 서버 투영본에서 읽는다.
 * 출발 항목이 지워졌으면 deleted로 온다(TR-5). hidden(이미 나간 연결로 보이는 상대 · 자기 자신)은 뺀다.
 * 받기 전 · 실패하면 빈 목록
 */
export function useIncomingLinks(
  scope: LinkScope,
  itemKey: string,
  hidden: ReadonlySet<string>,
): LinkTarget[] {
  const { data } = useQuery({
    queryKey: incomingQueryKey(scope, [itemKey]),
    queryFn: () => fetchIncoming(scope, [itemKey]),
  });
  return useMemo(
    () =>
      (data ?? [])
        .map((link) => link.source)
        .filter(
          (source) => !hidden.has(targetKey(source.documentId, source.itemKey)),
        ),
    [data, hidden],
  );
}

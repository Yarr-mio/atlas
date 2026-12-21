import { DEFAULT_DEV_DOC_FILTER, type DevDocFilter } from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { devDocFilterApi } from '@/features/dev-docs/filters/api/api';
import { meQuery } from '@/shared/query/me-query';
import { wsKeys } from '@/shared/query/keys';

/** 내 설정 아래에 둬서 SSE user_preference가 무효화한다 */
function filterKey(ws: string, projectKey: string) {
  return [...wsKeys.preferences(ws), 'dev-doc-filter', projectKey] as const;
}

/** 저장한 트리 필터. 바꾸면 화면에 바로 반영하고(낙관적) 서버에 기억한다. 실패하면 다시 읽는다 */
export function useDevDocFilter(ws: string, projectKey: string) {
  const client = useQueryClient();
  const queryKey = filterKey(ws, projectKey);
  const { data } = useQuery({
    queryKey,
    queryFn: () => devDocFilterApi.get(ws, projectKey),
  });
  const save = useMutation({
    mutationFn: (next: DevDocFilter) =>
      devDocFilterApi.put(ws, projectKey, next),
    onMutate: (next) => {
      client.setQueryData(queryKey, next);
    },
    onError: () => client.invalidateQueries({ queryKey }),
  });
  return {
    filter: data ?? DEFAULT_DEV_DOC_FILTER,
    setFilter: (next: DevDocFilter) => save.mutate(next),
  };
}

/** 내 담당 필터가 보는 내 사용자 id */
export function useMyUserId(): string | null {
  return useQuery(meQuery).data?.id ?? null;
}

import {
  applyDevDocFilterChange,
  DEFAULT_DEV_DOC_FILTER,
  type DevDocFilter,
  type UpdateDevDocFilterInput,
} from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { devDocFilterApi } from '@/features/dev-docs/filters/api/api';
import { meQuery } from '@/shared/query/me-query';
import { wsKeys } from '@/shared/query/keys';
import { serialMutation } from '@/shared/query/serial-mutation';

/** 내 설정 아래에 둬서 SSE user_preference가 무효화한다 */
function filterKey(ws: string, projectKey: string) {
  return [...wsKeys.preferences(ws), 'dev-doc-filter', projectKey] as const;
}

/**
 * 저장한 트리 필터. 바뀐 것만 화면에 바로 반영하고(낙관적) 서버에 기억한다.
 * 마지막 저장이 끝나면 다시 읽어 다른 탭에서 바꾼 것 · 실패한 것을 맞춘다
 */
export function useDevDocFilter(ws: string, projectKey: string) {
  const client = useQueryClient();
  const queryKey = filterKey(ws, projectKey);
  const { data } = useQuery({
    queryKey,
    queryFn: () => devDocFilterApi.get(ws, projectKey),
  });
  const serial = serialMutation(client, queryKey);
  const save = useMutation({
    ...serial.options,
    mutationFn: (change: UpdateDevDocFilterInput) =>
      devDocFilterApi.update(ws, projectKey, change),
    onMutate: async (change) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<DevDocFilter>(queryKey, (current) =>
        applyDevDocFilterChange(current ?? DEFAULT_DEV_DOC_FILTER, change),
      );
    },
    onSettled: () =>
      serial.isLast() ? client.invalidateQueries({ queryKey }) : undefined,
  });
  return {
    filter: data ?? DEFAULT_DEV_DOC_FILTER,
    changeFilter: (change: UpdateDevDocFilterInput) => save.mutate(change),
  };
}

/** 내 담당 필터가 보는 내 사용자 id */
export function useMyUserId(): string | null {
  return useQuery(meQuery).data?.id ?? null;
}

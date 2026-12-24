import type { DevLinkItem, DevLinkList } from '@polaris/schema';
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { devLinkApi } from '@/editors/links/dev/api/dev-link-api';
import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import type { LinkScope } from '@/editors/links/hooks/link-scope';
import { wsKeys } from '@/shared/query/keys';
import { pendingVariables } from '@/shared/query/pending-variables';
import { serialMutation } from '@/shared/query/serial-mutation';

/** projection · dev_doc · trash SSE가 wsKeys.devStatus 앞부분으로 무효화한다 */
function devLinksKey({ ws, projectKey, projectId, documentId }: LinkScope) {
  return [...wsKeys.devStatus(ws, projectId ?? projectKey), documentId];
}

function withAssignee(
  items: readonly DevLinkItem[],
  itemKey: string,
  assignee: DevLinkAssignee | null,
): DevLinkItem[] {
  const current = items.find((item) => item.itemKey === itemKey);
  return [
    ...items.filter((item) => item !== current),
    { itemKey, devDocs: [], ...current, assignee },
  ];
}

/** 지정할 항목과 담당(null이면 해제). 저장이 밀린 사이 다른 항목을 골라도 바뀌지 않게 저장마다 들고 간다 */
interface Assignment {
  readonly itemKey: string;
  readonly assignee: DevLinkAssignee | null;
}

/** 아직 답을 받지 못한 저장을 덮은 목록. 저장이 밀린 동안 다시 읽은 옛 값이 고른 담당을 되돌리지 않게 한다 */
const withPending = (
  client: QueryClient,
  mutationKey: readonly unknown[],
  { items }: DevLinkList,
): DevLinkList => ({
  items: pendingVariables<Assignment>(client, mutationKey).reduce<
    DevLinkItem[]
  >(
    (list, { itemKey, assignee }) => withAssignee(list, itemKey, assignee),
    items,
  ),
});

/** 이 문서 항목들의 개발 담당 · 투영된 개발 문서 */
export function useDevLinkList(scope: LinkScope) {
  const client = useQueryClient();
  const queryKey = devLinksKey(scope);
  return useQuery({
    queryKey,
    queryFn: async () =>
      withPending(client, queryKey, await devLinkApi.list(scope)),
  });
}

const patchAssignee = (
  client: QueryClient,
  queryKey: readonly unknown[],
  itemKey: string,
  assignee: DevLinkAssignee | null,
) =>
  client.setQueryData<DevLinkList>(
    queryKey,
    (list) => list && { items: withAssignee(list.items, itemKey, assignee) },
  );

export interface DevAssign {
  readonly assign: (itemKey: string, assignee: DevLinkAssignee | null) => void;
  /** 가장 최근에 거절된 저장의 원인. 다시 지정하거나 닫으면 null */
  readonly failure: Error | null;
  readonly dismiss: () => void;
}

/**
 * 개발 담당 지정 · 해제(CD-3). 바로 반영하고 저장마다 다시 읽는다(뒤에 밀린 저장은 withPending이 덮는다). 담당은 서버(RDB) 값이라 ⌘Z 대상이 아니다.
 * 실패하면 다시 읽어 되돌린다. mutation의 error는 마지막 저장 것만 보여, 앞 저장의 실패도 알리게 failure에 따로 둔다
 */
export function useDevAssign(scope: LinkScope): DevAssign {
  const client = useQueryClient();
  const [failure, setFailure] = useState<Error | null>(null);
  const queryKey = devLinksKey(scope);
  const { mutate } = useMutation({
    ...serialMutation(client, queryKey).options,
    mutationFn: ({ itemKey, assignee }: Assignment) =>
      devLinkApi.assign(scope, itemKey, { userId: assignee?.id ?? null }),
    onMutate: async ({ itemKey, assignee }) => {
      setFailure(null);
      await client.cancelQueries({ queryKey });
      patchAssignee(client, queryKey, itemKey, assignee);
    },
    onError: setFailure,
    onSettled: () => void client.invalidateQueries({ queryKey }),
  });
  const assign = useCallback<DevAssign['assign']>(
    (itemKey, assignee) => mutate({ itemKey, assignee }),
    [mutate],
  );
  const dismiss = useCallback(() => setFailure(null), []);
  return { assign, failure, dismiss };
}

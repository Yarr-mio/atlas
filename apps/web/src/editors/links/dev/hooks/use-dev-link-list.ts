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
import { serialMutation } from '@/shared/query/serial-mutation';

/** projection · dev_doc · trash SSE가 wsKeys.devStatus 앞부분으로 무효화한다 */
function devLinksKey({ ws, projectKey, projectId, documentId }: LinkScope) {
  return [...wsKeys.devStatus(ws, projectId ?? projectKey), documentId];
}

/** 이 문서 항목들의 개발 담당 · 투영된 개발 문서 */
export function useDevLinkList(scope: LinkScope) {
  return useQuery({
    queryKey: devLinksKey(scope),
    queryFn: () => devLinkApi.list(scope),
  });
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

/** 지정할 항목과 담당(null이면 해제). 저장이 밀린 사이 다른 항목을 골라도 바뀌지 않게 저장마다 들고 간다 */
interface Assignment {
  readonly itemKey: string;
  readonly assignee: DevLinkAssignee | null;
}

export interface DevAssign {
  readonly assign: (itemKey: string, assignee: DevLinkAssignee | null) => void;
  /** 가장 최근에 거절된 저장의 원인. 다시 지정하거나 닫으면 null */
  readonly failure: Error | null;
  readonly dismiss: () => void;
}

/**
 * 개발 담당 지정 · 해제(CD-3). 바로 반영하고 마지막 저장 뒤 다시 읽는다. 담당은 서버(RDB) 값이라 ⌘Z 대상이 아니다.
 * 실패하면 다시 읽어 되돌린다. mutation의 error는 마지막 저장 것만 보여, 앞 저장의 실패도 알리게 failure에 따로 둔다
 */
export function useDevAssign(scope: LinkScope): DevAssign {
  const client = useQueryClient();
  const [failure, setFailure] = useState<Error | null>(null);
  const queryKey = devLinksKey(scope);
  const serial = serialMutation(client, queryKey);
  const { mutate } = useMutation({
    ...serial.options,
    mutationFn: ({ itemKey, assignee }: Assignment) =>
      devLinkApi.assign(scope, itemKey, { userId: assignee?.id ?? null }),
    onMutate: async ({ itemKey, assignee }) => {
      setFailure(null);
      await client.cancelQueries({ queryKey });
      patchAssignee(client, queryKey, itemKey, assignee);
    },
    onError: setFailure,
    onSettled: () => {
      if (serial.isLast()) {
        void client.invalidateQueries({ queryKey });
      }
    },
  });
  const assign = useCallback<DevAssign['assign']>(
    (itemKey, assignee) => mutate({ itemKey, assignee }),
    [mutate],
  );
  const dismiss = useCallback(() => setFailure(null), []);
  return { assign, failure, dismiss };
}

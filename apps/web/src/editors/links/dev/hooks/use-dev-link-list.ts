import type { DevLinkItem, DevLinkList } from '@polaris/schema';
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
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

/**
 * 개발 담당 지정 · 해제(CD-3). 바로 반영하고 마지막 저장 뒤 다시 읽는다. 담당은 서버(RDB) 값이라 ⌘Z 대상이 아니다.
 * 실패하면 다시 읽어 되돌리고 error로 알린다
 */
export function useAssignDev(scope: LinkScope, itemKey: string) {
  const client = useQueryClient();
  const queryKey = devLinksKey(scope);
  const serial = serialMutation(client, queryKey);
  return useMutation({
    ...serial.options,
    mutationFn: (assignee: DevLinkAssignee | null) =>
      devLinkApi.assign(scope, itemKey, { userId: assignee?.id ?? null }),
    onMutate: async (assignee) => {
      await client.cancelQueries({ queryKey });
      patchAssignee(client, queryKey, itemKey, assignee);
    },
    onSettled: () => {
      if (serial.isLast()) {
        void client.invalidateQueries({ queryKey });
      }
    },
  });
}

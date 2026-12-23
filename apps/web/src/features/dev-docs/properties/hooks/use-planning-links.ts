import type { LinkTargetRef, PlanningLinkList } from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { linkQueryKey, targetKey } from '@/editors/links';
import { propertiesApi } from '@/features/dev-docs/properties/api/api';
import { useProject } from '@/features/project';
import { pendingVariables } from '@/shared/query/pending-variables';

export interface PlanningLinkTarget {
  ws: string;
  projectKey: string;
  devDocId: string;
}

const sameTarget = (a: LinkTargetRef, b: LinkTargetRef) =>
  targetKey(a.documentId, a.itemKey) === targetKey(b.documentId, b.itemKey);

const without = (
  { items }: PlanningLinkList,
  targets: readonly LinkTargetRef[],
): PlanningLinkList => ({
  items: items.filter(
    (item) => !targets.some((target) => sameTarget(item, target)),
  ),
});

/**
 * 이 개발 문서를 가리키는 FR · 화면(CD-3)과 연결 · 해제. 기획 문서가 저장되면 projection SSE가 다시 읽게 한다.
 * 해제는 바로 목록에서 빼고, 실패하면 다시 읽어 되돌린다. 답을 기다리는 해제는 그사이 다시 읽어도 돌아오지 않는다
 */
export function usePlanningLinks({
  ws,
  projectKey,
  devDocId,
}: PlanningLinkTarget) {
  const client = useQueryClient();
  const { data: project } = useProject(ws, projectKey);
  const linkProject = { ws, projectKey, projectId: project?.id ?? null };
  const queryKey = [...linkQueryKey(linkProject), 'dev-doc', devDocId];
  const refresh = () => client.invalidateQueries({ queryKey });
  const unlinkKey = [...queryKey, 'unlink'];
  const list = useQuery({
    queryKey,
    queryFn: async () => {
      const links = await propertiesApi.planningLinks(ws, projectKey, devDocId);
      return without(links, pendingVariables<LinkTargetRef>(client, unlinkKey));
    },
  });
  const [error, setError] = useState<Error | null>(null);
  const clearError = () => setError(null);
  const link = useMutation({
    mutationFn: (target: LinkTargetRef) =>
      propertiesApi.linkPlanning(ws, projectKey, devDocId, target),
    onMutate: clearError,
    onError: setError,
    onSettled: refresh,
  });
  const unlink = useMutation({
    mutationKey: unlinkKey,
    mutationFn: ({ documentId, itemKey }: LinkTargetRef) =>
      propertiesApi.unlinkPlanning(ws, projectKey, devDocId, {
        documentId,
        itemKey,
      }),
    onMutate: async (target) => {
      clearError();
      await client.cancelQueries({ queryKey });
      client.setQueryData<PlanningLinkList>(
        queryKey,
        (links) => links && without(links, [target]),
      );
    },
    onError: (cause) => {
      setError(cause);
      void refresh();
    },
  });
  return {
    linkProject,
    items: list.data?.items,
    /** 보여 줄 목록이 없다 */
    failed: list.isLoadingError,
    reload: () => void list.refetch(),
    /** 가장 최근에 거절된 연결 · 해제의 원인. 다시 연결 · 해제하면 null */
    error,
    link: link.mutate,
    unlink: unlink.mutate,
  };
}

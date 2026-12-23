import type { LinkTargetRef, PlanningLinkList } from '@polaris/schema';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { linkQueryKey, targetKey } from '@/editors/links';
import { propertiesApi } from '@/features/dev-docs/properties/api/api';
import { useProject } from '@/features/project';

export interface PlanningLinkTarget {
  ws: string;
  projectKey: string;
  devDocId: string;
}

const sameTarget = (a: LinkTargetRef, b: LinkTargetRef) =>
  targetKey(a.documentId, a.itemKey) === targetKey(b.documentId, b.itemKey);

/**
 * 이 개발 문서를 가리키는 FR · 화면(CD-3)과 연결 · 해제. 기획 문서가 저장되면 projection SSE가 다시 읽게 한다.
 * 해제는 바로 목록에서 빼고, 실패하면 다시 읽어 되돌린다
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
  const { data } = useQuery({
    queryKey,
    queryFn: () => propertiesApi.planningLinks(ws, projectKey, devDocId),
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
        (list) =>
          list && {
            items: list.items.filter((item) => !sameTarget(item, target)),
          },
      );
    },
    onError: (cause) => {
      setError(cause);
      return refresh();
    },
  });
  return {
    linkProject,
    items: data?.items,
    /** 가장 최근에 거절된 연결 · 해제의 원인. 다시 연결 · 해제하면 null */
    error,
    link: link.mutate,
    unlink: unlink.mutate,
  };
}

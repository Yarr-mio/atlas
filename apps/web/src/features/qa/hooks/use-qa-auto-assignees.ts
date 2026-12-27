import type { LinkTarget } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import {
  collectAutoAssigneeIds,
  qaCreateSourceApi,
} from '@/features/qa/api/create-sources';
import type { QaRefPick } from '@/features/qa/lib/create-refs';

/** 개발 문서와 브랜치 후보 */
export function useQaDevDocTree(ws: string, projectKey: string) {
  return useQuery({
    queryKey: ['qa-create-tree', ws, projectKey],
    queryFn: () => qaCreateSourceApi.tree(ws, projectKey),
  });
}

/** 만들기 창에서 고른 문서의 개발 담당 */
export function useQaAutoAssignees(
  ws: string,
  projectKey: string,
  picks: readonly QaRefPick[],
  targets: readonly LinkTarget[],
) {
  const tree = useQaDevDocTree(ws, projectKey);
  const auto = useQuery({
    queryKey: [
      'qa-auto-assignees',
      ws,
      projectKey,
      picks.map((pick) => pick.id).join(','),
      targets
        .map((target) => `${target.documentId}:${target.itemKey}`)
        .join(','),
    ],
    queryFn: () =>
      collectAutoAssigneeIds({
        ws,
        projectKey,
        tree: tree.data,
        picks,
        targets,
      }),
    enabled:
      (picks.length > 0 || targets.length > 0) &&
      (picks.length === 0 || tree.data !== undefined || tree.isError),
  });
  return {
    tree,
    autoIds: auto.data ?? [],
  };
}

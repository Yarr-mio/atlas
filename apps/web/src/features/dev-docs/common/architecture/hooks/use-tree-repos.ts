import { useCallback, useMemo } from 'react';
import type { ArchitectureRepo } from '@/editors/architecture';
import { toggleChange, useDevDocFilter } from '@/features/dev-docs/filters';
import { useRepositories } from '@/features/dev-docs/hooks/use-dev-docs';

/** 연결된 레포와 문서 트리의 레포 필터. 별칭으로 켜고 끈다 */
export function useTreeRepos(ws: string, projectKey: string) {
  const { data } = useRepositories(ws, projectKey);
  const { filter, changeFilter } = useDevDocFilter(ws, projectKey);
  const items = data?.items;
  const { repositoryIds } = filter;
  const repos = useMemo<ArchitectureRepo[]>(
    () =>
      (items ?? []).map(({ id, alias }) => ({
        alias,
        filtered: repositoryIds.includes(id),
      })),
    [items, repositoryIds],
  );
  const onRepoToggle = useCallback(
    (alias: string) => {
      const repo = items?.find((each) => each.alias === alias);
      if (repo) {
        const { id } = repo;
        changeFilter(
          toggleChange(repositoryIds.includes(id), { repositoryIds: [id] }),
        );
      }
    },
    [items, repositoryIds, changeFilter],
  );
  return { repos, onRepoToggle };
}

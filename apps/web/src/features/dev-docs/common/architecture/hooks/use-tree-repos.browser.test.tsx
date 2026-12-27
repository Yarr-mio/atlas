import {
  applyDevDocFilterChange,
  DEFAULT_DEV_DOC_FILTER,
  type DevDocFilter,
  UpdateDevDocFilterInput,
} from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { useTreeRepos } from '@/features/dev-docs/common/architecture/hooks/use-tree-repos';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeRepository } from '@/shared/testing/fake-dev-docs';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';

const BE = fakeRepository('BE', 'org/atlas-api');

function Repos() {
  const { repos, onRepoToggle } = useTreeRepos('polaris', 'ATLAS');
  return repos.map(({ alias, filtered }) => (
    <button
      key={alias}
      type="button"
      aria-pressed={filtered}
      onClick={() => onRepoToggle(alias)}
    >
      {alias}
    </button>
  ));
}

afterEach(() => vi.restoreAllMocks());

it('레포 별칭을 누르면 문서 트리의 레포 필터를 켜고 끈다', async () => {
  let filter: DevDocFilter = DEFAULT_DEV_DOC_FILTER;
  stubApi(({ method, path, body }) => {
    if (path.endsWith('/repositories')) {
      return { body: { items: [BE], githubApp: null } };
    }
    if (method === HttpMethod.Patch) {
      const change = UpdateDevDocFilterInput.parse(body);
      filter = applyDevDocFilterChange(filter, change);
    }
    return { body: filter };
  });
  const screen = await render(
    <QueryClientProvider client={createQueryClient()}>
      <Repos />
    </QueryClientProvider>,
  );
  const chip = screen.getByRole('button', { name: 'BE' });
  await chip.click();
  await expect.element(chip).toHaveAttribute('aria-pressed', 'true');
  await vi.waitFor(() => expect(filter.repositoryIds).toEqual([BE.id]));
  await chip.click();
  await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
  await vi.waitFor(() => expect(filter.repositoryIds).toEqual([]));
});

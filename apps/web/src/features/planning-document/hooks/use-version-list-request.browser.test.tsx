import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { useVersionListRequest } from '@/features/planning-document/hooks/use-version-list-request';
import { parsePlanningSearch } from '@/features/planning-document/lib/screens-view';
import { useVersionDialogs } from '@/features/versions';

function Page() {
  const dialogs = useVersionDialogs();
  useVersionListRequest(dialogs.openList);
  return <p>{dialogs.listOpen ? '목록 열림' : '목록 닫힘'}</p>;
}

function renderAt(path: string) {
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: '/doc',
    validateSearch: parsePlanningSearch,
    component: Page,
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  return { router, screen: render(<RouterProvider router={router} />) };
}

describe('주소로 버전 목록 열기 (C17 → C13)', () => {
  it('?versions=true면 목록 창을 열고 주소에서 뺀다', async () => {
    const { router, screen } = renderAt('/doc?versions=true');
    await expect.element((await screen).getByText('목록 열림')).toBeVisible();
    expect(router.state.location.search).toEqual({});
  });

  it('없으면 닫힌 채다', async () => {
    const { screen } = renderAt('/doc');
    await expect.element((await screen).getByText('목록 닫힘')).toBeVisible();
  });
});

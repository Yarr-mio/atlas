import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { QaTcBugList } from '@/features/qa/components/QaTcBugList';
import { savedBug } from '@/features/qa/testing/saved-bug';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, type ApiReply } from '@/shared/testing/stub-api';

const WS = 'polaris';
const KEY = 'ATLAS';
const ROW_ID = '0193f6b0-0000-7000-8000-000000000030';
const TC_PATH = `/w/${WS}/p/${KEY}/qa/QA-3`;
const BUG_PATH = `/w/${WS}/p/${KEY}/qa/bugs/BUG-2`;
const SHELL = {
  me: { name: '하늘', email: 'haneul@example.com' },
  workspaces: [{ slug: WS, name: 'Polaris 팀', role: 'owner' as const }],
};

async function renderList(reply: ApiReply) {
  const projects = readProjects(fakeProjects());
  const calls = stubShellApi(SHELL, (call: ApiCall) =>
    call.path.includes('/qa-bugs') ? reply : projects(call),
  );
  const root = createRootRoute();
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: TC_PATH,
        component: () => (
          <main>
            <QaTcBugList ws={WS} projectKey={KEY} rowId={ROW_ID} />
          </main>
        ),
      }),
      createRoute({
        getParentRoute: () => root,
        path: BUG_PATH,
        component: () => <h1>리포트 상세</h1>,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [TC_PATH] }),
  });
  const screen = await render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  return { screen, router, calls };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TC에 등록된 버그 리포트', () => {
  it('등록된 리포트를 보이고 누르면 상세로 간다', async () => {
    const { screen, router, calls } = await renderList({
      body: {
        items: [
          savedBug('fixing', {
            id: '0193f6b0-0000-7000-8000-0000000000b2',
            seq: 2,
            key: 'BUG-2',
            title: '두 번째 리포트',
          }),
          savedBug('drafting'),
        ],
      },
    });
    const link = screen.getByRole('link', { name: /BUG-2/ });
    await expect.element(link).toHaveTextContent('BUG-2두 번째 리포트수정 중');
    await expect
      .element(screen.getByRole('link', { name: /BUG-1/ }))
      .not.toBeInTheDocument();
    expect(calls.map((call) => call.path)).toContain(
      `/workspaces/${WS}/projects/${KEY}/qa-bugs?tcRowId=${ROW_ID}`,
    );
    await link.click();
    await expect
      .element(screen.getByRole('heading', { name: '리포트 상세' }))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(BUG_PATH);
  });

  it('등록된 리포트가 없으면 영역을 숨긴다', async () => {
    const { screen, calls } = await renderList({ body: { items: [] } });
    await expect
      .poll(() => calls.some((call) => call.path.includes('/qa-bugs')))
      .toBe(true);
    await expect
      .element(screen.getByRole('heading', { name: '버그 리포트' }))
      .not.toBeInTheDocument();
  });
});

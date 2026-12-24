import { QaBugIntent } from '@polaris/schema';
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
import { QaTcBugReportButton } from '@/features/qa/components/QaTcBugReportButton';
import { savedBug } from '@/features/qa/testing/saved-bug';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';

const WS = 'polaris';
const KEY = 'ATLAS';
const TC_PATH = `/w/${WS}/p/${KEY}/qa/QA-3`;
const BUGS_PATH = `/w/${WS}/p/${KEY}/qa/bugs`;
const SHELL = {
  me: { name: '하늘', email: 'haneul@example.com' },
  workspaces: [{ slug: WS, name: 'Polaris 팀', role: 'owner' as const }],
};

async function openDialog(status = 201) {
  const projects = readProjects(fakeProjects());
  stubShellApi(SHELL, (call: ApiCall) => {
    if (call.path.includes('/link-targets')) {
      return { body: { items: [] } };
    }
    if (call.method === HttpMethod.Post && call.path.endsWith('/qa-bugs')) {
      const { intent } = call.body as { intent: string };
      return status === 201
        ? {
            status,
            body: savedBug(
              intent === QaBugIntent.enum.draft ? 'drafting' : 'awaiting_fix',
            ),
          }
        : { status, body: { detail: '저장 실패' } };
    }
    return projects(call);
  });
  const root = createRootRoute();
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({
        getParentRoute: () => root,
        path: TC_PATH,
        component: () => (
          <QaTcBugReportButton
            ws={WS}
            projectKey={KEY}
            qaCaseId="0193f6b0-0000-7000-8000-000000000010"
            sheetId="0193f6b0-0000-7000-8000-000000000020"
            rowId="0193f6b0-0000-7000-8000-000000000030"
            rowIndex={0}
            links={[]}
          />
        ),
      }),
      createRoute({
        getParentRoute: () => root,
        path: BUGS_PATH,
        component: () => <h1>버그 리포트 목록</h1>,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [TC_PATH] }),
  });
  const screen = await render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  await screen.getByRole('button', { name: '버그 리포트 쓰기' }).click();
  await screen.getByLabelText('제목').fill('동의 풀림');
  await screen.getByRole('textbox', { name: '기능 영역' }).fill('로그인');
  await screen.getByRole('combobox', { name: '심각도' }).click();
  await screen.getByRole('option', { name: 'Major' }).click();
  return { screen, router };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TC에서 버그 리포트 쓰기', () => {
  it('올리면 버그 리포트 목록으로 이동한다', async () => {
    const { screen, router } = await openDialog();
    await screen.getByRole('button', { name: '올리기' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '버그 리포트 목록' }))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(BUGS_PATH);
  });

  it('임시 저장하면 모달만 닫고 TC에 남는다', async () => {
    const { screen, router } = await openDialog();
    await screen.getByRole('button', { name: '임시 저장' }).click();
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(TC_PATH);
  });

  it('저장에 실패하면 이동하지 않고 모달을 유지한다', async () => {
    const { screen, router } = await openDialog(500);
    await screen.getByRole('button', { name: '올리기' }).click();
    await expect.element(screen.getByRole('alert')).toBeVisible();
    expect(router.state.location.pathname).toBe(TC_PATH);
  });
});

import { type CollabDenyReason } from '@polaris/schema';
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { routeTree } from '@/routes/route-tree';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';

const collab = vi.hoisted(() => ({
  denied: null as CollabDenyReason | null,
}));

interface FakeProviderOptions {
  onAuthenticationFailed: (data: { reason: string }) => void;
}

/** 서버 없이 문서 연결을 흉내 낸다. 거절할 때는 API처럼 이유를 보낸다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  class FakeProvider {
    readonly awareness = null;

    constructor(options: FakeProviderOptions) {
      const { denied } = collab;
      if (denied) {
        queueMicrotask(() =>
          options.onAuthenticationFailed({ reason: denied }),
        );
      }
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const SHELL: FakeShell = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};

const TITLE = '이 문서를 볼 수 없습니다';
const BACK = '프로젝트 목록으로 돌아가기';
const TEAMLESS_BACK = '첫 화면으로 돌아가기';

async function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    context: { queryClient: createQueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const screen = await render(<RouterProvider router={router} />);
  return { screen, router };
}

beforeEach(() => {
  collab.denied = null;
  stubShellApi(SHELL, readProjects(fakeProjects()));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('I05 볼 수 없는 문서', () => {
  it.each([
    ['다른 팀 문서', '/w/outside-team/p/OUTSIDE/planning/prd'],
    ['없는 프로젝트', '/w/polaris/p/OUTSIDE/planning/prd'],
    ['없는 기획 문서 종류', '/w/polaris/p/OUTSIDE/planning/unknown'],
  ])(
    '%s 주소면 I05가 뜨고 앱 틀에 주소의 팀 · 프로젝트가 보이지 않는다',
    async (_, path) => {
      const { screen, router } = await renderAt(path);
      await expect
        .element(screen.getByRole('heading', { name: TITLE }))
        .toBeVisible();
      await expect
        .element(screen.getByRole('button', { name: /Polaris 팀/ }))
        .toBeVisible();
      expect(document.body.textContent).not.toContain('outside-team');
      expect(document.body.textContent).not.toContain('OUTSIDE');

      await screen.getByRole('button', { name: BACK }).click();
      await expect
        .poll(() => router.state.location.pathname)
        .toBe('/w/polaris/projects');
      await expect
        .element(screen.getByRole('heading', { name: TITLE }))
        .not.toBeInTheDocument();
    },
  );

  it('문서 연결이 거절(not_found)되면 I05가 뜨고 프로젝트 칸에 주소의 키가 보이지 않는다', async () => {
    collab.denied = 'not_found';
    const { screen } = await renderAt('/w/polaris/p/ATLAS/planning/prd');
    await expect
      .element(screen.getByRole('heading', { name: TITLE }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '모든 프로젝트' }))
      .toBeVisible();
    expect(screen.getByRole('button', { name: 'ATLAS' }).query()).toBeNull();
  });

  it.each([
    ['내보내진 팀 문서', '/w/polaris/p/ATLAS/planning/prd'],
    ['없는 기획 문서 종류', '/w/polaris/p/ATLAS/planning/unknown'],
  ])(
    '속한 팀이 없으면 %s 주소에서 앱 틀 없이 I05만 보이고 돌아가기는 팀 만들기로 간다',
    async (_, path) => {
      stubShellApi({ ...SHELL, workspaces: [] }, readProjects(fakeProjects()));
      const { screen, router } = await renderAt(path);
      await expect
        .element(screen.getByRole('heading', { name: TITLE }))
        .toBeVisible();
      expect(
        screen.getByRole('complementary', { name: '사이드바' }).query(),
      ).toBeNull();
      expect(
        screen.getByRole('navigation', { name: '경로' }).query(),
      ).toBeNull();
      expect(screen.getByRole('banner').query()).toBeNull();

      await screen.getByRole('button', { name: TEAMLESS_BACK }).click();
      await expect.poll(() => router.state.location.pathname).toBe('/w/new');
    },
  );

  it('볼 수 있는 문서면 I05 없이 프로젝트 칸에 키가 보인다', async () => {
    const { screen } = await renderAt('/w/polaris/p/ATLAS/planning/prd');
    await expect
      .element(screen.getByRole('button', { name: 'ATLAS' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'PRD' }))
      .toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: TITLE }).query()).toBeNull();
  });
});

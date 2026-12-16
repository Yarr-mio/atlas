import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render } from 'vitest-browser-react';
import { routeTree } from '@/routes/route-tree';
import { createQueryClient } from '@/shared/query/query-client';
import type { FakeShell } from '@/shared/testing/fake-shell';

/** 팀 하나(polaris)의 주인으로 로그인한 사람 */
export const OWNER_SHELL: FakeShell = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};

/** 앱 전체 라우트를 path에서 시작하는 메모리 라우터(쿼리 캐시는 새로) */
export function routerAt(path: string) {
  return createRouter({
    routeTree,
    context: { queryClient: createQueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

/** path에서 앱을 그린다 */
export async function renderAt(path: string) {
  const router = routerAt(path);
  const screen = await render(<RouterProvider router={router} />);
  return { screen, router };
}

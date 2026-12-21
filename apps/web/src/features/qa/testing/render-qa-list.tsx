import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render } from 'vitest-browser-react';
import {
  QaListPage,
  type QaListPageProps,
} from '@/features/qa/components/QaListPage';
import { createQueryClient } from '@/shared/query/query-client';

/** 목록 화면을 라우터와 함께 그리며 행 링크가 경로를 읽을 수 있게 함 */
export async function renderQaList(props: QaListPageProps) {
  const queryClient = createQueryClient();
  const rootRoute = createRootRoute({
    component: () => (
      <QueryClientProvider client={queryClient}>
        <Outlet />
      </QueryClientProvider>
    ),
  });
  const listRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/w/$ws/p/$projectKey/qa',
    component: () => <QaListPage {...props} />,
  });
  const detailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/w/$ws/p/$projectKey/qa/$qaKey',
    validateSearch: (search: Record<string, unknown>) => search,
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([listRoute, detailRoute]),
    history: createMemoryHistory({
      initialEntries: [`/w/${props.ws}/p/${props.projectKey}/qa`],
    }),
  });
  const screen = await render(<RouterProvider router={router} />);
  return { screen, router };
}

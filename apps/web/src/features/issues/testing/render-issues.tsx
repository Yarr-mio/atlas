import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultStringifySearch,
  Outlet,
  type RouterHistory,
  RouterProvider,
} from '@tanstack/react-router';
import { render } from 'vitest-browser-react';
import { IssueBoardPage } from '@/features/issues/board/components/IssueBoardPage';
import {
  filterOf,
  type IssueSearch,
  issueSearchOf,
  parseIssueSearch,
  sortOf,
} from '@/features/issues/filters/lib/issue-filter';
import { IssueListPage } from '@/features/issues/list/components/IssueListPage';
import { createQueryClient } from '@/shared/query/query-client';

/** #300 라우트가 들어오기 전까지 보드 · 목록을 같은 모양의 주소(필터는 검색 값)로 그린다 */
export const BOARD_PATH = '/w/polaris/p/ATLAS/issues/board';
export const LIST_PATH = '/w/polaris/p/ATLAS/issues/list';
const PARAMS = { ws: 'polaris', projectKey: 'ATLAS' };

function routeTree(history: RouterHistory, queryClient: QueryClient) {
  const go = (path: string, search: IssueSearch) =>
    history.push(`${path}${defaultStringifySearch(search)}`);
  const root = createRootRoute({
    component: () => (
      <QueryClientProvider client={queryClient}>
        <Outlet />
      </QueryClientProvider>
    ),
  });
  const board = createRoute({
    getParentRoute: () => root,
    path: BOARD_PATH,
    validateSearch: parseIssueSearch,
    component: function Board() {
      return (
        <IssueBoardPage
          {...PARAMS}
          filter={filterOf(board.useSearch())}
          onFilterChange={(next) => go(BOARD_PATH, issueSearchOf(next))}
          onNewIssue={() => undefined}
        />
      );
    },
  });
  const list = createRoute({
    getParentRoute: () => root,
    path: LIST_PATH,
    validateSearch: parseIssueSearch,
    component: function List() {
      const search = list.useSearch();
      const [filter, sort] = [filterOf(search), sortOf(search)];
      return (
        <IssueListPage
          title="목록"
          {...PARAMS}
          filter={filter}
          sort={sort}
          onFilterChange={(next) => go(LIST_PATH, issueSearchOf(next, sort))}
          onSortChange={(next) => go(LIST_PATH, issueSearchOf(filter, next))}
        />
      );
    },
  });
  return root.addChildren([board, list]);
}

function routerAt(path: string) {
  const queryClient = createQueryClient();
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({
    routeTree: routeTree(history, queryClient),
    history,
  });
  return { router, history, queryClient };
}

/**
 * 보드 · 목록을 path에서 그린다. queryClient로 SSE 무효화를 흉내 내고,
 * reload로 지금 주소(검색 값 포함)를 새 라우터 · 새 쿼리 캐시로 다시 연다(새로 고침)
 */
export async function renderIssues(path: string) {
  const first = routerAt(path);
  const screen = await render(<RouterProvider router={first.router} />);
  let current = first;
  const reload = async () => {
    const { pathname, search } = current.history.location;
    current = routerAt(`${pathname}${search}`);
    await screen.rerender(
      <RouterProvider key={crypto.randomUUID()} router={current.router} />,
    );
  };
  return {
    screen,
    reload,
    get history() {
      return current.history;
    },
    get queryClient() {
      return current.queryClient;
    },
  };
}

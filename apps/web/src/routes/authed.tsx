import { createRoute, Outlet, redirect } from '@tanstack/react-router';
import { ShellDataProvider } from '@/features/app-shell';
import { rootRoute } from '@/routes/root';

function AuthedLayout() {
  const { shell } = authedRoute.useRouteContext();
  return (
    <ShellDataProvider value={shell}>
      <Outlet />
    </ShellDataProvider>
  );
}

/** 로그인 가드: 로그인 안 한 채 앱 경로(`/`, `/w/...`)에 오면 /login으로 */
export const authedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authed',
  beforeLoad: async ({ context }) => {
    const shell = await context.loadShell();
    if (!shell) {
      redirect({ throw: true, to: '/login', search: {} });
    }
    return { shell };
  },
  component: AuthedLayout,
});

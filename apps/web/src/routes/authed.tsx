import { createRoute, redirect } from '@tanstack/react-router';
import { loadShellData } from '@/features/app-shell';
import { rootRoute } from '@/routes/root';

/** 로그인 가드: 로그인 안 한 채 앱 경로(`/`, `/w/...`)에 오면 /login으로. 나 · 내 팀을 쿼리 캐시에 채운다 */
export const authedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: '_authed',
  beforeLoad: async ({ context }) => {
    const shell = await loadShellData(context.queryClient);
    if (!shell) {
      redirect({ throw: true, to: '/login', search: {} });
    }
    return { shell };
  },
});

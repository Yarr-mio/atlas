import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import type { ShellData } from '@/features/app-shell';

export interface RouterContext {
  /** 로그인한 사람과 그 팀. 로그인 안 했으면 null (테스트는 가짜를 넣는다) */
  loadShell: () => Promise<ShellData | null>;
}

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
});

import { createRoute, redirect } from '@tanstack/react-router';
import { AppShell, DEFAULT_PLANNING_KIND } from '@/features/app-shell';
import { authedRoute } from '@/routes/authed';

export const projectRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: 'w/$ws/p/$projectKey',
  component: AppShell,
});

/** 프로젝트 첫 화면은 기획 문서(IA-5) */
export const projectIndexRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: '/',
  beforeLoad: ({ params }) => {
    redirect({
      throw: true,
      to: '/w/$ws/p/$projectKey/planning/$kind',
      params: { ...params, kind: DEFAULT_PLANNING_KIND },
      replace: true,
    });
  },
});

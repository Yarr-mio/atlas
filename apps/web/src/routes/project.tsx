import { createRoute, redirect } from '@tanstack/react-router';
import { DEFAULT_PLANNING_KIND } from '@/features/app-shell';
import { UnviewableDocument } from '@/features/unviewable-document';
import { shellRoute } from '@/routes/shell';

export const projectRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: 'w/$ws/p/$projectKey',
  /** 없는 기획 문서 종류 등 프로젝트 아래 모르는 주소(I05) */
  notFoundComponent: UnviewableDocument,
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

import { createRoute } from '@tanstack/react-router';
import { AppShell } from '@/features/app-shell';
import { authedRoute } from '@/routes/authed';

/** 앱 틀(사이드바 + 상단 바) 아래 화면: 프로젝트 · B01 · 팀 설정 · 개인 설정 */
export const shellRoute = createRoute({
  getParentRoute: () => authedRoute,
  id: '_shell',
  component: AppShell,
});

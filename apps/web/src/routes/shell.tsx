import { createRoute } from '@tanstack/react-router';
import { AppShell, useTeamlessProjectRoute } from '@/features/app-shell';
import { SearchCommand } from '@/features/search';
import { TeamlessUnviewableDocument } from '@/features/unviewable-document';
import { authedRoute } from '@/routes/authed';

/** 팀이 없는 사람의 프로젝트 주소는 앱 틀 없이 I05, 나머지는 앱 틀 */
function ShellLayout() {
  return useTeamlessProjectRoute() ? (
    <TeamlessUnviewableDocument />
  ) : (
    <AppShell search={<SearchCommand />} />
  );
}

/** 앱 틀(사이드바 + 상단 바) 아래 화면: 프로젝트 · B01 · 팀 설정 · 개인 설정 */
export const shellRoute = createRoute({
  getParentRoute: () => authedRoute,
  id: '_shell',
  component: ShellLayout,
});

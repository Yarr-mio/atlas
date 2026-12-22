import { Outlet, useNavigate, useRouter } from '@tanstack/react-router';
import { type ReactNode, useCallback, useState } from 'react';
import {
  HideRouteScopeProvider,
  useVisibleRouteScope,
} from '@/features/app-shell/hooks/hide-route-scope';
import { ForgetProjectProvider } from '@/features/app-shell/hooks/last-project';
import { useShellScope } from '@/features/app-shell/lib/shell-scope';
import { Sidebar } from '@/features/app-shell/components/Sidebar';
import { SidebarCollapsed } from '@/features/app-shell/components/SidebarCollapsed';
import { TopBar } from '@/features/app-shell/components/TopBar';
import {
  PageCrumbsProvider,
  PresenceSlotProvider,
} from '@/features/app-shell/components/top-bar-slot';
import { useSidebarArea } from '@/features/app-shell/hooks/use-sidebar-area';
import { useWorkspaceEvents } from '@/shared/realtime/use-workspace-events';

/** 지금 보는 팀의 SSE. 팀에서 빠지면 팀 목록을 다시 읽고 첫 화면으로 보낸다 */
function useTeamEvents(ws: string | undefined) {
  const router = useRouter();
  const navigate = useNavigate();
  const onAccessLost = useCallback(() => {
    void router.invalidate().then(() => navigate({ to: '/' }));
  }, [router, navigate]);
  useWorkspaceEvents(ws, onAccessLost);
}

/** 앱 틀: 사이드바 · 상단 바 · 본문(IA-1). 프로젝트 화면과 프로젝트 밖 화면(B01 · 팀 설정 · 개인 설정)이 함께 쓴다 */
export interface AppShellProps {
  /** 상단 바 검색 입구(⌘K). 검색 기능을 라우트가 끼운다 */
  search?: ReactNode;
}

export function AppShell({ search }: AppShellProps) {
  const { route, hide } = useVisibleRouteScope();
  const { scope, forget } = useShellScope(route);
  useTeamEvents(scope.workspace?.slug);
  const area = useSidebarArea();
  const [collapsed, setCollapsed] = useState(false);
  const [presenceSlot, setPresenceSlot] = useState<HTMLElement | null>(null);
  const [pageCrumbs, setPageCrumbs] = useState<readonly string[]>([]);

  return (
    <div data-app-shell className="flex h-screen">
      {collapsed ? (
        <SidebarCollapsed
          scope={scope}
          area={area}
          onExpand={() => setCollapsed(false)}
        />
      ) : (
        <Sidebar
          scope={scope}
          area={area}
          onCollapse={() => setCollapsed(true)}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          scope={scope}
          presenceSlotRef={setPresenceSlot}
          search={search}
          pageCrumbs={pageCrumbs}
        />
        <main className="relative min-h-0 flex-1 overflow-auto">
          <ForgetProjectProvider value={forget}>
            <HideRouteScopeProvider value={hide}>
              <PresenceSlotProvider value={presenceSlot}>
                <PageCrumbsProvider value={setPageCrumbs}>
                  <Outlet />
                </PageCrumbsProvider>
              </PresenceSlotProvider>
            </HideRouteScopeProvider>
          </ForgetProjectProvider>
        </main>
      </div>
    </div>
  );
}

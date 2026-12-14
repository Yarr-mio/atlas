import { Outlet, useNavigate, useRouter } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import {
  HideRouteScopeProvider,
  useVisibleRouteScope,
} from '@/features/app-shell/hide-route-scope';
import {
  ForgetProjectProvider,
  useLastProjectMemory,
} from '@/features/app-shell/last-project';
import { useShellData } from '@/features/app-shell/shell-data';
import { resolveShellScope } from '@/features/app-shell/shell-scope';
import { Sidebar } from '@/features/app-shell/Sidebar';
import { SidebarCollapsed } from '@/features/app-shell/SidebarCollapsed';
import { TopBar } from '@/features/app-shell/TopBar';
import { PresenceSlotProvider } from '@/features/app-shell/top-bar-slot';
import { useSidebarArea } from '@/features/app-shell/use-sidebar-area';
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
export function AppShell() {
  const { route, hide } = useVisibleRouteScope();
  const { last, forget } = useLastProjectMemory(route.project);
  const { workspaces } = useShellData();
  const scope = resolveShellScope(route, last, workspaces);
  useTeamEvents(scope.workspace?.slug);
  const area = useSidebarArea();
  const [collapsed, setCollapsed] = useState(false);
  const [presenceSlot, setPresenceSlot] = useState<HTMLElement | null>(null);

  return (
    <div className="flex h-screen">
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
        <TopBar scope={scope} presenceSlotRef={setPresenceSlot} />
        <main className="min-h-0 flex-1 overflow-auto">
          <ForgetProjectProvider value={forget}>
            <HideRouteScopeProvider value={hide}>
              <PresenceSlotProvider value={presenceSlot}>
                <Outlet />
              </PresenceSlotProvider>
            </HideRouteScopeProvider>
          </ForgetProjectProvider>
        </main>
      </div>
    </div>
  );
}

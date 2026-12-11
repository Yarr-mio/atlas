import { Outlet } from '@tanstack/react-router';
import { useState } from 'react';
import {
  ForgetProjectProvider,
  useLastProjectMemory,
} from '@/features/app-shell/last-project';
import { useShellData } from '@/features/app-shell/shell-data';
import {
  resolveShellScope,
  useRouteScope,
} from '@/features/app-shell/shell-scope';
import { Sidebar } from '@/features/app-shell/Sidebar';
import { SidebarCollapsed } from '@/features/app-shell/SidebarCollapsed';
import { TopBar } from '@/features/app-shell/TopBar';
import { useSidebarArea } from '@/features/app-shell/use-sidebar-area';

/** 앱 틀: 사이드바 · 상단 바 · 본문(IA-1). 프로젝트 화면과 프로젝트 밖 화면(B01 · 팀 설정 · 개인 설정)이 함께 쓴다 */
export function AppShell() {
  const route = useRouteScope();
  const { last, forget } = useLastProjectMemory(route.project);
  const { workspaces } = useShellData();
  const scope = resolveShellScope(route, last, workspaces);
  const area = useSidebarArea();
  const [collapsed, setCollapsed] = useState(false);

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
        <TopBar scope={scope} />
        <main className="min-h-0 flex-1 overflow-auto">
          <ForgetProjectProvider value={forget}>
            <Outlet />
          </ForgetProjectProvider>
        </main>
      </div>
    </div>
  );
}

import { Outlet } from '@tanstack/react-router';
import { useState } from 'react';
import { Sidebar } from '@/features/app-shell/Sidebar';
import { SidebarCollapsed } from '@/features/app-shell/SidebarCollapsed';
import { TopBar } from '@/features/app-shell/TopBar';
import { useCurrentProject } from '@/features/app-shell/use-current-project';
import { useSidebarArea } from '@/features/app-shell/use-sidebar-area';

/** 프로젝트 화면 틀: 사이드바 · 상단 바 · 본문(IA-1). 오른쪽 패널은 문서 화면이 둔다 */
export function AppShell() {
  const { ws, projectKey } = useCurrentProject();
  const area = useSidebarArea();
  const [collapsed, setCollapsed] = useState(false);
  const params = { ws, projectKey };

  return (
    <div className="flex h-screen">
      {collapsed ? (
        <SidebarCollapsed
          params={params}
          area={area}
          onExpand={() => setCollapsed(false)}
        />
      ) : (
        <Sidebar
          params={params}
          area={area}
          onCollapse={() => setCollapsed(true)}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

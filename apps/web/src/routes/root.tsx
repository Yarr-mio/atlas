import { QueryClientProvider } from '@tanstack/react-query';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { useState } from 'react';
import type { ShellData } from '@/features/app-shell';
import { createQueryClient } from '@/shared/query/query-client';

export interface RouterContext {
  /** 로그인한 사람과 그 팀. 로그인 안 했으면 null (테스트는 가짜를 넣는다) */
  loadShell: () => Promise<ShellData | null>;
}

/** 서버 상태 캐시는 앱(라우터) 하나에 하나 (ST-3) */
function RootLayout() {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <Outlet />
    </QueryClientProvider>
  );
}

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

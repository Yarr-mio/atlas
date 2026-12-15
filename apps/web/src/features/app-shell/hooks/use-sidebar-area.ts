import { useMatches } from '@tanstack/react-router';
import { useState } from 'react';
import { DEFAULT_AREA } from '@/features/app-shell/lib/areas';
import type { AppArea } from '@/features/app-shell/lib/areas';

function useRouteArea(): AppArea | undefined {
  return useMatches({
    select: (matches) =>
      matches.findLast((match) => match.staticData.area)?.staticData.area,
  });
}

/** 영역이 없는 화면(휴지통 · 프로젝트 설정)에서는 직전 영역을 그대로 보인다(IA-7) */
export function useSidebarArea(): AppArea {
  const routeArea = useRouteArea();
  const [lastArea, setLastArea] = useState<AppArea>(routeArea ?? DEFAULT_AREA);
  if (routeArea && routeArea !== lastArea) {
    setLastArea(routeArea);
  }
  return routeArea ?? lastArea;
}

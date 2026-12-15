import { useParams } from '@tanstack/react-router';
import {
  type LastProject,
  useLastProjectMemory,
  useRememberedProject,
} from '@/features/app-shell/hooks/last-project';
import type { ProjectParams } from '@/features/app-shell/lib/project-links';
import type { ShellWorkspace } from '@/features/app-shell/api/shell-data';
import { useShellData } from '@/features/app-shell/api/shell-data';

/** 앱 틀이 그리는 범위: 팀만(B01 · 팀 설정), 팀 + 프로젝트, 둘 다 없음(팀이 없는 사람의 개인 설정) */
export interface ShellScope {
  ws: string | undefined;
  workspace: ShellWorkspace | undefined;
  project: ProjectParams | undefined;
}

export interface RouteScope {
  ws: string | undefined;
  project: ProjectParams | undefined;
}

export const NO_ROUTE_SCOPE: RouteScope = { ws: undefined, project: undefined };

/** 주소에 있는 팀 · 프로젝트 */
export function useRouteScope(): RouteScope {
  const { ws, projectKey } = useParams({ strict: false });
  return {
    ws,
    project: ws && projectKey ? { ws, projectKey } : undefined,
  };
}

/**
 * 주소의 팀이 내 팀이 아니면(다른 팀 · 없는 팀) 주소를 쓰지 않는다.
 * 서버가 404로 답하기 전(로딩 중)에도 그 slug가 팀 칸에 보이거나 기억되지 않게 한다
 */
export function ownRouteScope(
  route: RouteScope,
  workspaces: ShellWorkspace[],
): RouteScope {
  return workspaces.some((item) => item.slug === route.ws)
    ? route
    : NO_ROUTE_SCOPE;
}

/** 팀: 주소 → 가장 최근에 연 프로젝트의 팀 → 첫 팀. 내 팀이 아닌 것은 건너뛴다 */
export function resolveWorkspace(
  route: RouteScope,
  recent: ProjectParams[],
  workspaces: ShellWorkspace[],
): ShellWorkspace | undefined {
  const mine = (ws: string | undefined) =>
    workspaces.find((item) => item.slug === ws);
  return (
    mine(route.ws) ??
    recent.map((item) => mine(item.ws)).find((item) => item !== undefined) ??
    workspaces[0]
  );
}

/**
 * 프로젝트: 주소 → 그 팀에서 마지막으로 연 프로젝트(피그마 B01 · F03 · F04 · K01 사이드바).
 * 기억 하나와 그것을 잊는 함수를 함께 돌려준다(I05 · 프로젝트 삭제가 쓴다)
 */
export function useShellScope(visibleRoute: RouteScope): {
  scope: ShellScope;
  forget: LastProject['forget'];
} {
  const { workspaces } = useShellData();
  const route = ownRouteScope(visibleRoute, workspaces);
  const memory = useLastProjectMemory(route.project);
  const workspace = resolveWorkspace(route, memory.recent, workspaces);
  const remembered = useRememberedProject(
    route.project ? undefined : workspace?.slug,
    memory,
  );
  return {
    scope: {
      ws: workspace?.slug,
      workspace,
      project: route.project ?? remembered,
    },
    forget: memory.forget,
  };
}

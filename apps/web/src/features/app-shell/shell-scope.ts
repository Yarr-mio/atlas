import { useParams } from '@tanstack/react-router';
import type { ProjectParams } from '@/features/app-shell/project-links';
import type { ShellWorkspace } from '@/features/app-shell/shell-data';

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

/** 주소에 있는 팀 · 프로젝트 */
export function useRouteScope(): RouteScope {
  const { ws, projectKey } = useParams({ strict: false });
  return {
    ws,
    project: ws && projectKey ? { ws, projectKey } : undefined,
  };
}

/**
 * 팀: 주소 → 직전 프로젝트의 팀 → 첫 팀.
 * 프로젝트: 주소 → 같은 팀이면 직전 프로젝트(피그마 B01 · F03 · F04 · K01 사이드바)
 */
export function resolveShellScope(
  route: RouteScope,
  last: ProjectParams | undefined,
  workspaces: ShellWorkspace[],
): ShellScope {
  const ws = route.ws ?? last?.ws ?? workspaces[0]?.slug;
  const project = route.project ?? (last?.ws === ws ? last : undefined);
  return {
    ws,
    workspace: workspaces.find((item) => item.slug === ws),
    project,
  };
}

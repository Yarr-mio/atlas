import type { LinkProps } from '@tanstack/react-router';
import { DEFAULT_PLANNING_KIND } from '@/features/app-shell/lib/areas';
import type { AppArea, PlanningKind } from '@/features/app-shell/lib/areas';

export interface ProjectParams {
  ws: string;
  projectKey: string;
}

export function planningLink(
  params: ProjectParams,
  kind: PlanningKind,
): LinkProps {
  return {
    to: '/w/$ws/p/$projectKey/planning/$kind',
    params: { ...params, kind },
  };
}

const AREA_LINK: Record<AppArea, (params: ProjectParams) => LinkProps> = {
  planning: (params) => planningLink(params, DEFAULT_PLANNING_KIND),
  dev: (params) => ({ to: '/w/$ws/p/$projectKey/docs', params }),
  qa: (params) => ({
    to: '/w/$ws/p/$projectKey/qa',
    params,
  }),
};

export function areaLink(params: ProjectParams, area: AppArea): LinkProps {
  return AREA_LINK[area](params);
}

export function trashLink(params: ProjectParams): LinkProps {
  return { to: '/w/$ws/p/$projectKey/trash', params };
}

export function projectSettingsLink(params: ProjectParams): LinkProps {
  return { to: '/w/$ws/p/$projectKey/settings', params };
}

export function projectListLink(ws: string): LinkProps {
  return { to: '/w/$ws/projects', params: { ws } };
}

export function newProjectLink(ws: string): LinkProps {
  return { to: '/w/$ws/projects/new', params: { ws } };
}

export function projectHomeLink(params: ProjectParams): LinkProps {
  return { to: '/w/$ws/p/$projectKey', params };
}

export function aiConnectLink(): LinkProps {
  return { to: '/me/settings', search: { tab: 'apps' } };
}

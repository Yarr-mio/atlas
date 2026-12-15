import type { LinkProps } from '@tanstack/react-router';
import { projectListLink } from '@/features/app-shell/lib/project-links';
import type { ShellData } from '@/features/app-shell/api/shell-data';

export function teamSettingsLink(ws: string): LinkProps {
  return { to: '/w/$ws/settings', params: { ws }, search: { tab: 'members' } };
}

export const CREATE_TEAM_LINK: LinkProps = { to: '/w/new' };

/** `/`로 들어오면: 팀이 없으면 팀 만들기(A04), 있으면 첫 팀의 프로젝트 목록(B01) */
export function homeLinkOf(shell: ShellData): LinkProps {
  const [first] = shell.workspaces;
  return first ? projectListLink(first.slug) : CREATE_TEAM_LINK;
}

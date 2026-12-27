import type { LinkProps } from '@tanstack/react-router';
import { readRecentProjects } from '@/features/app-shell/lib/last-project-storage';
import {
  projectListLink,
  projectSettingsLink,
} from '@/features/app-shell/lib/project-links';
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

/** 이 브라우저에서 마지막으로 연 내 팀 프로젝트의 설정(F08). 기억이 없으면 처음 화면 */
export function lastSettingsLinkOf(shell: ShellData): LinkProps {
  const recent = readRecentProjects().find(({ ws }) =>
    shell.workspaces.some(({ slug }) => slug === ws),
  );
  return recent ? projectSettingsLink(recent) : homeLinkOf(shell);
}

import type { LinkProps } from '@tanstack/react-router';
import { projectHomeLink } from '@/features/app-shell/project-links';
import type {
  ShellData,
  ShellWorkspace,
} from '@/features/app-shell/shell-data';

export function teamSettingsLink(ws: string): LinkProps {
  return { to: '/w/$ws/settings', params: { ws }, search: { tab: 'members' } };
}

export const CREATE_TEAM_LINK: LinkProps = { to: '/w/new' };

/** 팀을 고르면 그 팀의 첫 프로젝트로, 프로젝트가 아직 없으면 팀 설정으로 */
export function teamHomeLink(workspace: ShellWorkspace): LinkProps {
  const [firstProject] = workspace.projects;
  return firstProject
    ? projectHomeLink({ ws: workspace.slug, projectKey: firstProject.key })
    : teamSettingsLink(workspace.slug);
}

/** `/`로 들어오면: 팀이 없으면 팀 만들기(A04), 있으면 첫 팀 */
export function homeLinkOf(shell: ShellData): LinkProps {
  const [first] = shell.workspaces;
  return first ? teamHomeLink(first) : CREATE_TEAM_LINK;
}

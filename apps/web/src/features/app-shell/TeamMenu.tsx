import { useNavigate } from '@tanstack/react-router';
import { ChevronsUpDown, Plus, Settings } from 'lucide-react';
import { projectHomeLink } from '@/features/app-shell/project-links';
import { ROLE_LABEL } from '@/features/app-shell/role-label';
import type { ShellWorkspace } from '@/features/app-shell/shell-data';
import { useShellData } from '@/features/app-shell/shell-data';
import { TeamMark } from '@/features/app-shell/TeamMark';
import { useCurrentProject } from '@/features/app-shell/use-current-project';
import { cx, Menu, MenuItem, MenuSeparator } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

function TeamTrigger({
  workspace,
  ws,
}: {
  workspace?: ShellWorkspace;
  ws: string;
}) {
  const name = workspace?.name ?? ws;
  return (
    <>
      <TeamMark name={name} />
      <span className="truncate text-body font-medium text-text">{name}</span>
      {workspace && (
        <span className="rounded-sm bg-surface-muted px-2 py-0.5 text-caption text-text-secondary">
          {ROLE_LABEL[workspace.role]}
        </span>
      )}
      <ChevronsUpDown
        aria-hidden
        className="ml-auto size-4 shrink-0 text-icon-subtle"
      />
    </>
  );
}

/** G01 팀 선택. 새 팀 · 팀 설정은 W02-05에서 연결한다 */
export function TeamMenu() {
  const { workspaces } = useShellData();
  const { ws, workspace } = useCurrentProject();
  const navigate = useNavigate();

  const selectTeam = (target: ShellWorkspace) => {
    const [firstProject] = target.projects;
    if (firstProject) {
      void navigate(
        projectHomeLink({ ws: target.slug, projectKey: firstProject.key }),
      );
    }
  };

  return (
    <Menu
      label="팀 선택"
      className="w-60"
      trigger={(props) => (
        <button
          type="button"
          className={cx(
            'flex h-8 w-full items-center gap-2 rounded-control p-1 text-left hover:bg-surface-hover',
            FOCUS_RING,
          )}
          {...props}
        >
          <TeamTrigger workspace={workspace} ws={ws} />
        </button>
      )}
    >
      <p className="px-2 pt-1 pb-1.5 text-caption text-text-tertiary">팀</p>
      {workspaces.map((item) => (
        <MenuItem
          key={item.slug}
          icon={<TeamMark name={item.name} />}
          shortcut={ROLE_LABEL[item.role]}
          selected={item.slug === ws}
          disabled={item.projects.length === 0}
          onSelect={() => selectTeam(item)}
        >
          {item.name}
        </MenuItem>
      ))}
      <MenuSeparator />
      <MenuItem icon={<Plus />} disabled onSelect={() => undefined}>
        새 팀 만들기
      </MenuItem>
      <MenuItem icon={<Settings />} disabled onSelect={() => undefined}>
        팀 설정 · 멤버
      </MenuItem>
    </Menu>
  );
}

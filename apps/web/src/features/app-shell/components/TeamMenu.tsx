import { useNavigate } from '@tanstack/react-router';
import { ChevronsUpDown, Plus, Settings } from 'lucide-react';
import { ROLE_LABEL } from '@/features/app-shell/lib/role-label';
import type { ShellWorkspace } from '@/features/app-shell/api/shell-data';
import { useShellData } from '@/features/app-shell/api/shell-data';
import { projectListLink } from '@/features/app-shell/lib/project-links';
import {
  CREATE_TEAM_LINK,
  teamSettingsLink,
} from '@/features/app-shell/lib/team-links';
import { TeamMark } from '@/features/app-shell/components/TeamMark';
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

export interface TeamMenuProps {
  ws: string;
  workspace: ShellWorkspace | undefined;
}

/** G01 팀 선택 · 새 팀 만들기(A04) · 팀 설정(F04) */
export function TeamMenu({ ws, workspace }: TeamMenuProps) {
  const { workspaces } = useShellData();
  const navigate = useNavigate();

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
          onSelect={() => void navigate(projectListLink(item.slug))}
        >
          {item.name}
        </MenuItem>
      ))}
      <MenuSeparator />
      <MenuItem
        icon={<Plus />}
        onSelect={() => void navigate(CREATE_TEAM_LINK)}
      >
        새 팀 만들기
      </MenuItem>
      <MenuItem
        icon={<Settings />}
        onSelect={() => void navigate(teamSettingsLink(ws))}
      >
        팀 설정 · 멤버
      </MenuItem>
    </Menu>
  );
}

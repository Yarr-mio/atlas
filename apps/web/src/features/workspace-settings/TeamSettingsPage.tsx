import { can } from '@polaris/policy';
import type { WorkspaceSummary } from '@polaris/schema';
import { Plus, Users } from 'lucide-react';
import { type ReactNode, useCallback, useState } from 'react';
import { Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';
import { AgentGuideSection } from '@/features/workspace-settings/AgentGuideSection';
import { workspaceApi } from '@/features/workspace-settings/api';
import { AuditSection } from '@/features/workspace-settings/AuditSection';
import { GeneralSection } from '@/features/workspace-settings/GeneralSection';
import { InviteDialog } from '@/features/workspace-settings/InviteDialog';
import { InviteLinkDialog } from '@/features/workspace-settings/InviteLinkDialog';
import { InvitesSection } from '@/features/workspace-settings/InvitesSection';
import { MembersSection } from '@/features/workspace-settings/MembersSection';
import {
  TEAM_SETTINGS_TAB_LABEL,
  type TeamSettingsTab,
  visibleTabs,
} from '@/features/workspace-settings/settings-search';
import { useResource } from '@/shared/use-resource';

export interface TeamSettingsPageProps {
  ws: string;
  tab: TeamSettingsTab;
  onTabChange: (tab: TeamSettingsTab) => void;
  /** 팀 이름이 바뀌어 사이드바 팀 목록을 다시 읽어야 할 때 */
  onTeamChanged: () => void;
}

const TeamDialog = { Invite: 'invite', Link: 'link' } as const;
type TeamDialog = (typeof TeamDialog)[keyof typeof TeamDialog];

function allowed(
  workspace: WorkspaceSummary,
  action: Parameters<typeof can>[1],
) {
  return can({ workspaceId: workspace.id, role: workspace.role }, action, {
    workspaceId: workspace.id,
  });
}

interface TabBodyProps {
  tab: TeamSettingsTab;
  workspace: WorkspaceSummary;
  version: number;
  onRenamed: () => void;
  onCreateLink: () => void;
}

function TabBody({
  tab,
  workspace,
  version,
  onRenamed,
  onCreateLink,
}: TabBodyProps) {
  const ws = workspace.slug;
  const bodies: Record<TeamSettingsTab, () => ReactNode> = {
    general: () => (
      <GeneralSection
        key={workspace.name}
        workspace={workspace}
        onSaved={onRenamed}
      />
    ),
    members: () => (
      <MembersSection
        key={version}
        ws={ws}
        manageable={allowed(workspace, 'member.role')}
      />
    ),
    invites: () => (
      <InvitesSection key={version} ws={ws} onCreateLink={onCreateLink} />
    ),
    'agent-guide': () => (
      <AgentGuideSection
        ws={ws}
        editable={allowed(workspace, 'workspace.settings')}
      />
    ),
    audit: () => <AuditSection ws={ws} />,
  };
  return bodies[tab]();
}

function Tabs({
  tabs,
  current,
  onChange,
}: {
  tabs: TeamSettingsTab[];
  current: TeamSettingsTab;
  onChange: (tab: TeamSettingsTab) => void;
}) {
  return (
    <div role="tablist" className="flex gap-6">
      {tabs.map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={key === current}
          onClick={() => onChange(key)}
          className={cx(
            'border-b-2 px-2.5 pb-2.5 text-body',
            key === current
              ? 'border-border-accent font-medium text-text-accent'
              : 'border-transparent text-text-secondary hover:text-text',
            FOCUS_RING,
          )}
        >
          {TEAM_SETTINGS_TAB_LABEL[key]}
        </button>
      ))}
    </div>
  );
}

interface TeamDialogsProps {
  ws: string;
  open: TeamDialog | null;
  onOpen: (dialog: TeamDialog | null) => void;
  onChanged: () => void;
}

/** H04 팀 초대 · K04 초대 링크 */
function TeamDialogs({ ws, open, onOpen, onChanged }: TeamDialogsProps) {
  return (
    <>
      <InviteDialog
        ws={ws}
        open={open === TeamDialog.Invite}
        onClose={() => onOpen(null)}
        onSent={() => {
          onOpen(null);
          onChanged();
        }}
        onCreateLink={() => onOpen(TeamDialog.Link)}
      />
      <InviteLinkDialog
        ws={ws}
        open={open === TeamDialog.Link}
        onClose={() => onOpen(null)}
        onChanged={onChanged}
      />
    </>
  );
}

interface HeaderProps {
  name: string;
  /** 초대 권한이 없으면 버튼을 숨긴다 */
  onInvite?: () => void;
  children: ReactNode;
}

/** Settings/Header: 제목 · 팀 이름 · 오른쪽 초대하기(→ H04) · 탭 */
function TeamSettingsHeader({ name, onInvite, children }: HeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b border-border bg-surface px-7 pt-6">
      <div className="flex items-center gap-3">
        <span className="flex size-8 items-center justify-center rounded-control bg-surface-muted text-icon">
          <Users aria-hidden className="size-4" />
        </span>
        <div className="flex flex-1 flex-col">
          <h1 className="text-h1 font-semibold text-text">팀 설정</h1>
          <span className="text-caption text-text-tertiary">{name}</span>
        </div>
        {onInvite && (
          <Button leadingIcon={<Plus aria-hidden />} onClick={onInvite}>
            초대하기
          </Button>
        )}
      </div>
      {children}
    </header>
  );
}

/** F04 ~ F07 팀 설정: 머리(제목 · 탭 · 초대하기) + 탭 본문 + 초대 창(H04 · K04) */
export function TeamSettingsPage({
  ws,
  tab,
  onTabChange,
  onTeamChanged,
}: TeamSettingsPageProps) {
  const load = useCallback(() => workspaceApi.get(ws), [ws]);
  const workspace = useResource(load);
  const [dialog, setDialog] = useState<TeamDialog | null>(null);
  const [version, setVersion] = useState(0);

  if (!workspace.data) {
    return null;
  }
  const team = workspace.data;
  const tabs = visibleTabs(team.role);
  const current = tabs.includes(tab) ? tab : (tabs[0] ?? tab);
  const canInvite = allowed(team, 'member.invite');

  return (
    <div className="flex min-h-screen flex-col bg-surface-subtle">
      <TeamSettingsHeader
        name={team.name}
        onInvite={canInvite ? () => setDialog(TeamDialog.Invite) : undefined}
      >
        <Tabs tabs={tabs} current={current} onChange={onTabChange} />
      </TeamSettingsHeader>
      <section role="tabpanel" className="max-w-240 p-7">
        <TabBody
          tab={current}
          workspace={team}
          version={version}
          onRenamed={() => {
            workspace.reload();
            onTeamChanged();
          }}
          onCreateLink={() => setDialog(TeamDialog.Link)}
        />
      </section>
      {canInvite && (
        <TeamDialogs
          ws={ws}
          open={dialog}
          onOpen={setDialog}
          onChanged={() => setVersion((v) => v + 1)}
        />
      )}
    </div>
  );
}

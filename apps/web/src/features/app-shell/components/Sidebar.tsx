import { Bot, PanelLeftClose, Settings, Trash } from 'lucide-react';
import { AccountMenu } from '@/features/app-shell/components/AccountMenu';
import type { AppArea } from '@/features/app-shell/lib/areas';
import { AreaNav } from '@/features/app-shell/components/AreaNav';
import { AreaSegment } from '@/features/app-shell/components/AreaSegment';
import { NavItem } from '@/features/app-shell/components/NavItem';
import {
  aiConnectLink,
  projectSettingsLink,
  trashLink,
} from '@/features/app-shell/lib/project-links';
import type { ProjectParams } from '@/features/app-shell/lib/project-links';
import type { ShellScope } from '@/features/app-shell/lib/shell-scope';
import { TeamMenu } from '@/features/app-shell/components/TeamMenu';
import { IconButton } from '@/ui';

export interface SidebarProps {
  scope: ShellScope;
  area: AppArea;
  onCollapse: () => void;
}

function ProjectLinks({ params }: { params: ProjectParams }) {
  return (
    <>
      <NavItem link={trashLink(params)} icon={<Trash aria-hidden />}>
        휴지통
      </NavItem>
      <NavItem
        link={projectSettingsLink(params)}
        icon={<Settings aria-hidden />}
      >
        프로젝트 설정
      </NavItem>
    </>
  );
}

/** Atlas/Sidebar. 프로젝트가 정해지지 않은 화면은 팀 선택 · 계정만 */
export function Sidebar({ scope, area, onCollapse }: SidebarProps) {
  return (
    <aside
      aria-label="사이드바"
      className="flex h-full w-64 shrink-0 flex-col gap-3 border-r border-border-subtle bg-surface-subtle p-3"
    >
      {scope.ws && <TeamMenu ws={scope.ws} workspace={scope.workspace} />}
      {scope.project ? (
        <>
          <AreaSegment params={scope.project} current={area} />
          <AreaNav params={scope.project} area={area} />
        </>
      ) : (
        <div className="flex-1" />
      )}
      <div className="flex flex-col gap-0.5">
        <NavItem link={aiConnectLink()} icon={<Bot aria-hidden />}>
          AI 연결
        </NavItem>
        {scope.project && <ProjectLinks params={scope.project} />}
        <div className="h-px bg-border-subtle" />
        <div className="flex items-center gap-2 pt-2">
          <AccountMenu />
          <IconButton
            variant="ghost"
            size="sm"
            label="사이드바 접기"
            icon={<PanelLeftClose />}
            onClick={onCollapse}
          />
        </div>
      </div>
    </aside>
  );
}

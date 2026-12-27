import {
  Bot,
  CircleCheck,
  FileText,
  LayoutGrid,
  PanelLeftOpen,
  Settings,
  Trash,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { APP_AREAS, AREA_TITLE } from '@/features/app-shell/lib/areas';
import type { AppArea } from '@/features/app-shell/lib/areas';
import { IconNavItem } from '@/features/app-shell/components/NavItem';
import {
  aiConnectLink,
  areaLink,
  projectSettingsLink,
  trashLink,
} from '@/features/app-shell/lib/project-links';
import type { ProjectParams } from '@/features/app-shell/lib/project-links';
import { useShellData } from '@/features/app-shell/api/shell-data';
import type { ShellScope } from '@/features/app-shell/lib/shell-scope';
import { TeamMark } from '@/features/app-shell/components/TeamMark';
import { Avatar, IconButton } from '@/ui';

const AREA_ICON: Record<AppArea, ReactNode> = {
  planning: <LayoutGrid aria-hidden />,
  dev: <FileText aria-hidden />,
  qa: <CircleCheck aria-hidden />,
};

function Divider() {
  return <div className="h-px w-6 shrink-0 bg-border-subtle" />;
}

function ProjectIcons({
  params,
  area,
}: {
  params: ProjectParams;
  area: AppArea;
}) {
  return (
    <>
      <nav aria-label="영역" className="flex flex-col gap-1">
        {APP_AREAS.map((item) => (
          <IconNavItem
            key={item}
            link={areaLink(params, item)}
            icon={AREA_ICON[item]}
            label={AREA_TITLE[item]}
            current={item === area}
          />
        ))}
      </nav>
      <div className="flex-1" />
      <IconNavItem
        link={trashLink(params)}
        icon={<Trash aria-hidden />}
        label="휴지통"
      />
      <IconNavItem
        link={projectSettingsLink(params)}
        icon={<Settings aria-hidden />}
        label="프로젝트 설정"
      />
    </>
  );
}

export interface SidebarCollapsedProps {
  scope: ShellScope;
  area: AppArea;
  onExpand: () => void;
}

/** Atlas/Sidebar Collapsed (I06). 프로젝트가 정해지지 않은 화면은 팀 · 계정만 */
export function SidebarCollapsed({
  scope,
  area,
  onExpand,
}: SidebarCollapsedProps) {
  const { me } = useShellData();
  const teamName = scope.workspace?.name ?? scope.ws;

  return (
    <aside
      aria-label="사이드바"
      className="flex h-full w-14 shrink-0 flex-col items-center gap-2 border-r border-border-subtle bg-surface-subtle py-3"
    >
      {teamName && (
        <>
          <span
            className="flex size-8 items-center justify-center"
            title={teamName}
          >
            <TeamMark name={teamName} />
          </span>
          <Divider />
        </>
      )}
      {scope.project ? (
        <ProjectIcons params={scope.project} area={area} />
      ) : (
        <div className="flex-1" />
      )}
      <IconNavItem
        link={aiConnectLink()}
        icon={<Bot aria-hidden />}
        label="AI 연결"
      />
      <Divider />
      <Avatar name={me.name} size={24} />
      <IconButton
        variant="ghost"
        label="사이드바 펼치기"
        icon={<PanelLeftOpen />}
        onClick={onExpand}
      />
    </aside>
  );
}

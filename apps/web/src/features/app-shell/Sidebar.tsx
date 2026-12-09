import { PanelLeftClose, Settings, Trash } from 'lucide-react';
import { AccountMenu } from '@/features/app-shell/AccountMenu';
import type { AppArea } from '@/features/app-shell/areas';
import { AreaNav } from '@/features/app-shell/AreaNav';
import { AreaSegment } from '@/features/app-shell/AreaSegment';
import { NavItem } from '@/features/app-shell/NavItem';
import {
  projectSettingsLink,
  trashLink,
} from '@/features/app-shell/project-links';
import type { ProjectParams } from '@/features/app-shell/project-links';
import { TeamMenu } from '@/features/app-shell/TeamMenu';
import { IconButton } from '@/ui';

export interface SidebarProps {
  params: ProjectParams;
  area: AppArea;
  onCollapse: () => void;
}

/** Atlas/Sidebar */
export function Sidebar({ params, area, onCollapse }: SidebarProps) {
  return (
    <aside
      aria-label="사이드바"
      className="flex h-full w-64 shrink-0 flex-col gap-3 border-r border-border-subtle bg-surface-subtle p-3"
    >
      <TeamMenu />
      <AreaSegment params={params} current={area} />
      <AreaNav params={params} area={area} />
      <div className="flex flex-col gap-0.5">
        <NavItem link={trashLink(params)} icon={<Trash aria-hidden />}>
          휴지통
        </NavItem>
        <NavItem
          link={projectSettingsLink(params)}
          icon={<Settings aria-hidden />}
        >
          프로젝트 설정
        </NavItem>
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

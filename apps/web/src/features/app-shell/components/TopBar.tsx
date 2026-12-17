import { Bell, ChevronDown, Kanban } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProjectMenu } from '@/features/app-shell/components/ProjectMenu';
import type { ShellScope } from '@/features/app-shell/lib/shell-scope';
import { useBreadcrumb } from '@/features/app-shell/hooks/use-breadcrumb';
import { useSwitcherLabel } from '@/features/app-shell/hooks/use-switcher-label';
import { Button, IconButton } from '@/ui';

function Breadcrumb() {
  const crumbs = useBreadcrumb();
  return (
    <nav aria-label="경로" className="min-w-0 flex-1 truncate">
      <ol className="flex items-center gap-2 text-body-sm text-text-tertiary">
        {crumbs.map((crumb) => (
          <li key={crumb} className="flex items-center gap-2">
            <span aria-hidden>/</span>
            {crumb}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** 이슈 메뉴(웨이브 13) · 종(웨이브 10)은 자리만 둔다. 검색 입구는 라우트가 넣고, 접속자는 문서 화면이 TopBarPresence로 채운다 */
function TopBarActions({
  presenceSlotRef,
  search,
}: Pick<TopBarProps, 'presenceSlotRef' | 'search'>) {
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        disabled
        leadingIcon={<Kanban aria-hidden />}
        trailingIcon={<ChevronDown aria-hidden />}
      >
        이슈
      </Button>
      {search}
      <IconButton
        variant="ghost"
        size="sm"
        disabled
        label="나에게 온 요청"
        icon={<Bell />}
      />
      <div ref={presenceSlotRef} className="flex" />
    </>
  );
}

export interface TopBarProps {
  scope: ShellScope;
  /** 접속자 자리 DOM을 받는다(TopBarPresence) */
  presenceSlotRef: (element: HTMLElement | null) => void;
  /** 상단 바 검색 입구(⌘K, IA-6) */
  search?: ReactNode;
}

/** Atlas/TopBar. 팀이 없으면 프로젝트 전환이 없다 */
export function TopBar({ scope, presenceSlotRef, search }: TopBarProps) {
  const label = useSwitcherLabel(scope.project);
  return (
    <header className="flex h-13 shrink-0 items-center gap-3 border-b border-border-subtle bg-surface px-4">
      {scope.ws && (
        <ProjectMenu
          ws={scope.ws}
          teamName={scope.workspace?.name ?? scope.ws}
          projectKey={scope.project?.projectKey}
          label={label}
        />
      )}
      <Breadcrumb />
      <TopBarActions presenceSlotRef={presenceSlotRef} search={search} />
    </header>
  );
}

import { ChevronDown, Kanban } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProjectMenu } from '@/features/app-shell/components/ProjectMenu';
import type { ShellScope } from '@/features/app-shell/lib/shell-scope';
import { InboxBell } from '@/features/inbox';
import { useBreadcrumb } from '@/features/app-shell/hooks/use-breadcrumb';
import { useSwitcherLabel } from '@/features/app-shell/hooks/use-switcher-label';
import { Button } from '@/ui';

function Breadcrumb({ extra }: { extra: readonly string[] }) {
  const crumbs = [...useBreadcrumb(), ...extra];
  return (
    <nav aria-label="경로" className="min-w-0 flex-1 truncate">
      <ol className="flex items-center gap-2 text-body-sm text-text-tertiary">
        {crumbs.map((crumb, index) => (
          <li key={`${index}-${crumb}`} className="flex items-center gap-2">
            <span aria-hidden>/</span>
            {crumb}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** 이슈 메뉴(웨이브 13)는 자리만 둔다. 검색 입구는 라우트가 넣고, 종은 팀 안에서만, 접속자는 문서 화면이 TopBarPresence로 채운다 */
function TopBarActions({
  ws,
  presenceSlotRef,
  search,
}: Pick<TopBarProps, 'presenceSlotRef' | 'search'> & { ws?: string }) {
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
      {ws && <InboxBell ws={ws} />}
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
  /** 문서 화면이 경로 끝에 더한 칸(useTopBarCrumbs) */
  pageCrumbs?: readonly string[];
}

/** Atlas/TopBar. 팀이 없으면 프로젝트 전환이 없다 */
export function TopBar({
  scope,
  presenceSlotRef,
  search,
  pageCrumbs = [],
}: TopBarProps) {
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
      <Breadcrumb extra={pageCrumbs} />
      <TopBarActions
        ws={scope.ws}
        presenceSlotRef={presenceSlotRef}
        search={search}
      />
    </header>
  );
}

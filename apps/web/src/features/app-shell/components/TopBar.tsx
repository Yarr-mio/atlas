import { Bell, ChevronDown, Kanban, Search } from 'lucide-react';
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

/** 이슈 메뉴(웨이브 13) · 검색(웨이브 8) · 종(웨이브 10)은 자리만 둔다. 접속자는 문서 화면이 TopBarPresence로 채운다 */
function TopBarActions({
  presenceSlotRef,
}: Pick<TopBarProps, 'presenceSlotRef'>) {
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
      <button
        type="button"
        disabled
        className="flex h-8 w-65 items-center gap-2 rounded-control border border-border bg-surface px-3 text-body-sm text-text-placeholder disabled:cursor-not-allowed"
      >
        <Search aria-hidden className="size-4 text-icon-subtle" />
        Atlas에서 검색 (⌘ K)
      </button>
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
}

/** Atlas/TopBar. 팀이 없으면 프로젝트 전환이 없다 */
export function TopBar({ scope, presenceSlotRef }: TopBarProps) {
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
      <TopBarActions presenceSlotRef={presenceSlotRef} />
    </header>
  );
}

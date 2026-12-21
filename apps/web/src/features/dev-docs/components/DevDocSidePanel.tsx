import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import {
  type SidePanel,
  SidePanelTab,
} from '@/features/dev-docs/hooks/use-side-panel';
import {
  DevDocPropertiesTab,
  type DevDocPropertiesProps,
} from '@/features/dev-docs/properties';
import { cx, IconButton } from '@/ui';

const TAB_LABEL: Readonly<Record<SidePanelTab, string>> = {
  [SidePanelTab.Properties]: '속성',
  [SidePanelTab.Comments]: '댓글',
};
const TABS = [SidePanelTab.Properties, SidePanelTab.Comments] as const;

export interface DevDocSidePanelProps extends DevDocPropertiesProps {
  panel: SidePanel;
  /** `댓글` 탭 자리를 알린다(본문 댓글이 그 안에 그린다) */
  commentsRef: (host: HTMLDivElement | null) => void;
}

function Tabs({ panel }: { panel: SidePanel }) {
  return (
    <div role="tablist" aria-label="문서 패널" className="flex flex-1 gap-1">
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={panel.tab === tab}
          onClick={() => panel.setTab(tab)}
          className={cx(
            'border-b-2 px-2 py-1 text-body-sm',
            panel.tab === tab
              ? 'border-border-accent font-semibold text-text-accent'
              : 'border-transparent text-text-secondary hover:text-text',
          )}
        >
          {TAB_LABEL[tab]}
        </button>
      ))}
    </div>
  );
}

/**
 * D01 오른쪽 패널(IA-1 3열, 접기 가능): `속성` · `댓글`(W11-07 I01) 탭.
 * `댓글` 탭 자리는 늘 두고 본문 댓글이 그 안에 그린다
 */
export function DevDocSidePanel({
  panel,
  commentsRef,
  ...target
}: DevDocSidePanelProps) {
  if (!panel.open) {
    return (
      <div className="shrink-0 border-border-subtle p-2 lg:border-l">
        <IconButton
          label="패널 열기"
          icon={<PanelRightOpen aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => panel.setOpen(true)}
        />
      </div>
    );
  }
  const comments = panel.tab === SidePanelTab.Comments;
  return (
    <aside
      aria-label={TAB_LABEL[panel.tab]}
      className="flex shrink-0 flex-col border-border-subtle bg-surface lg:w-80 lg:border-l max-lg:border-t"
    >
      <header className="flex items-center gap-2 border-b border-border-subtle px-4 py-2">
        <Tabs panel={panel} />
        <IconButton
          label="패널 접기"
          icon={<PanelRightClose aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => panel.setOpen(false)}
        />
      </header>
      {!comments && <DevDocPropertiesTab {...target} />}
      <div
        ref={commentsRef}
        hidden={!comments}
        className="flex min-h-0 flex-1 flex-col"
      />
    </aside>
  );
}

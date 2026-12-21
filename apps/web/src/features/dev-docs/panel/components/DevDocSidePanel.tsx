import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useId } from 'react';
import {
  DEFAULT_PANEL_TAB,
  DEV_DOC_PANEL_TABS,
  type DevDocPanelTab,
  type DevDocPanelTarget,
} from '@/features/dev-docs/panel/components/panel-tabs';
import {
  useDevDocPanel,
  useDevDocPanelState,
} from '@/features/dev-docs/panel/hooks/dev-doc-panel';
import { cx, IconButton } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const PANEL_LABEL = '문서 패널';

interface TabListProps {
  idPrefix: string;
  tabs: readonly DevDocPanelTab[];
  current: string;
  onChange: (id: string) => void;
}

function TabList({ idPrefix, tabs, current, onChange }: TabListProps) {
  return (
    <div role="tablist" aria-label={PANEL_LABEL} className="flex flex-1 gap-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`${idPrefix}-${tab.id}`}
          type="button"
          role="tab"
          aria-selected={tab.id === current}
          aria-controls={`${idPrefix}-panel`}
          onClick={() => onChange(tab.id)}
          className={cx(
            'border-b-2 px-3 pt-2 pb-1.5 text-body',
            tab.id === current
              ? 'border-border-accent font-medium text-text-accent'
              : 'border-transparent text-text-secondary hover:text-text',
            FOCUS_RING,
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

function activeTab(
  tabs: readonly DevDocPanelTab[],
  id: string,
): DevDocPanelTab {
  return tabs.find((tab) => tab.id === id) ?? DEFAULT_PANEL_TAB;
}

/** 고른 탭 내용 + 늘 남겨 둘 탭(keepMounted, 고르지 않았으면 숨김) */
function TabContents({
  tabs,
  current,
  target,
}: {
  tabs: readonly DevDocPanelTab[];
  current: DevDocPanelTab;
  target: DevDocPanelTarget;
}) {
  return (
    <>
      {!current.keepMounted && <current.Content {...target} />}
      {tabs
        .filter((tab) => tab.keepMounted)
        .map((tab) => (
          <div key={tab.id} hidden={tab.id !== current.id} className="h-full">
            <tab.Content {...target} />
          </div>
        ))}
    </>
  );
}

/**
 * 개발 문서 오른쪽 패널(IA-1 3열, 접기 가능): 탭 줄 + 고른 탭 내용. 열림 · 고른 탭은 문서 화면이 갖고
 * (본문 댓글이 `댓글` 탭으로 바꾼다), 없으면 패널이 갖는다. 이 문서에 맞는 탭만 둔다(고정 문서는 댓글 없음)
 */
export function DevDocSidePanel(target: DevDocPanelTarget) {
  const idPrefix = useId();
  const own = useDevDocPanelState();
  const { open, setOpen, tab: currentId, setTab } = useDevDocPanel() ?? own;
  const tabs = DEV_DOC_PANEL_TABS.filter(
    (tab) => tab.available?.(target.head) ?? true,
  );
  if (!open) {
    return (
      <div className="shrink-0 border-border-subtle p-2 lg:border-l">
        <IconButton
          label="패널 열기"
          icon={<PanelRightOpen aria-hidden />}
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
        />
      </div>
    );
  }
  const tab = activeTab(tabs, currentId);
  return (
    <aside
      aria-label={PANEL_LABEL}
      className="flex shrink-0 flex-col border-border-subtle bg-surface lg:w-80 lg:border-l max-lg:border-t"
    >
      <header className="flex items-end gap-1 border-b border-border-subtle px-3 pt-2">
        <TabList
          idPrefix={idPrefix}
          tabs={tabs}
          current={tab.id}
          onChange={setTab}
        />
        <IconButton
          label="패널 접기"
          icon={<PanelRightClose aria-hidden />}
          variant="ghost"
          size="sm"
          className="mb-1"
          onClick={() => setOpen(false)}
        />
      </header>
      <div
        id={`${idPrefix}-panel`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-${tab.id}`}
        className="min-h-0 flex-1 overflow-auto"
      >
        <TabContents tabs={tabs} current={tab} target={target} />
      </div>
    </aside>
  );
}

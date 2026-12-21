import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useId, useState } from 'react';
import {
  DEFAULT_PANEL_TAB,
  DEV_DOC_PANEL_TABS,
  type DevDocPanelTab,
  type DevDocPanelTarget,
} from '@/features/dev-docs/panel/components/panel-tabs';
import { cx, IconButton } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const PANEL_LABEL = '문서 패널';

interface TabListProps {
  idPrefix: string;
  current: string;
  onChange: (id: string) => void;
}

function TabList({ idPrefix, current, onChange }: TabListProps) {
  return (
    <div role="tablist" aria-label={PANEL_LABEL} className="flex flex-1 gap-1">
      {DEV_DOC_PANEL_TABS.map((tab) => (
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

function activeTab(id: string): DevDocPanelTab {
  return DEV_DOC_PANEL_TABS.find((tab) => tab.id === id) ?? DEFAULT_PANEL_TAB;
}

/** 개발 문서 오른쪽 패널(IA-1 3열, 접기 가능): 탭 줄 + 고른 탭 내용 하나 */
export function DevDocSidePanel(target: DevDocPanelTarget) {
  const idPrefix = useId();
  const [open, setOpen] = useState(true);
  const [current, setCurrent] = useState(DEFAULT_PANEL_TAB.id);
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
  const tab = activeTab(current);
  return (
    <aside
      aria-label={PANEL_LABEL}
      className="flex shrink-0 flex-col border-border-subtle bg-surface lg:w-80 lg:border-l max-lg:border-t"
    >
      <header className="flex items-end gap-1 border-b border-border-subtle px-3 pt-2">
        <TabList idPrefix={idPrefix} current={tab.id} onChange={setCurrent} />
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
        <tab.Content {...target} />
      </div>
    </aside>
  );
}

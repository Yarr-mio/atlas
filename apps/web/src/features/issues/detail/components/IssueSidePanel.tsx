import type { IssueDetail } from '@polaris/schema';
import { useState } from 'react';
import { IssueLinksTab } from '@/features/issues/detail/components/IssueLinksTab';
import { IssueProperties } from '@/features/issues/detail/components/IssueProperties';
import type { IssuePatch } from '@/features/issues/detail/hooks/use-issue-save';
import { useIssueLinks } from '@/features/issues/detail/hooks/use-issue-links';
import type { IssueTarget } from '@/features/issues/lib/links';
import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const PanelTab = { Properties: 'properties', Links: 'links' } as const;
type PanelTab = (typeof PanelTab)[keyof typeof PanelTab];

const TAB_LABEL: Readonly<Record<PanelTab, string>> = {
  properties: '속성',
  links: '연결',
};

export interface IssueSidePanelProps {
  target: IssueTarget;
  issue: IssueDetail;
  onSave: (patch: IssuePatch) => void;
}

/** E04 오른쪽 패널: 속성 · 연결 탭 */
export function IssueSidePanel({ target, issue, onSave }: IssueSidePanelProps) {
  const [tab, setTab] = useState<PanelTab>(PanelTab.Properties);
  const links = useIssueLinks(target).data?.items ?? [];
  return (
    <aside
      aria-label="이슈 속성"
      className="flex w-80 shrink-0 flex-col border-l border-border-subtle bg-surface"
    >
      <div
        role="tablist"
        className="flex gap-1 border-b border-border-subtle px-4"
      >
        {Object.values(PanelTab).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={key === tab}
            onClick={() => setTab(key)}
            className={cx(
              'border-b-2 px-2.5 py-2.5 text-body-sm',
              key === tab
                ? 'border-border-accent font-medium text-text-accent'
                : 'border-transparent text-text-secondary hover:text-text',
              FOCUS_RING,
            )}
          >
            {TAB_LABEL[key]}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        aria-label={TAB_LABEL[tab]}
        className="flex-1 overflow-auto"
      >
        {tab === PanelTab.Properties ? (
          <IssueProperties
            target={target}
            issue={issue}
            links={links}
            onSave={onSave}
          />
        ) : (
          <IssueLinksTab target={target} links={links} />
        )}
      </div>
    </aside>
  );
}

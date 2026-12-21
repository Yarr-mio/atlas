import { DevDocLinkSections } from '@/features/dev-docs/links';
import type { DevDocPanelTarget } from '@/features/dev-docs/panel/components/panel-tabs';
import { DevDocPropertiesPanel } from '@/features/dev-docs/properties';

/** 속성 탭: 속성 아래에 백링크 · PR · 이슈 절(W11-05) */
export function PropertiesTab({ ws, projectKey, devDocId }: DevDocPanelTarget) {
  const target = { ws, projectKey, devDocId };
  return (
    <DevDocPropertiesPanel {...target}>
      <DevDocLinkSections {...target} />
    </DevDocPropertiesPanel>
  );
}

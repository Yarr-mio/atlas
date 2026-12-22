import { DevDocBacklinks } from '@/features/dev-docs/links';
import type { DevDocPanelTarget } from '@/features/dev-docs/panel/components/panel-tabs';

/** 백링크 탭(D01 · D4): 이 문서를 링크한 문서 */
export function BacklinksTab({ ws, projectKey, devDocId }: DevDocPanelTarget) {
  return (
    <DevDocBacklinks ws={ws} projectKey={projectKey} devDocId={devDocId} />
  );
}

import type { ReactNode } from 'react';
import { PANEL_SECTION_TITLE } from '@/editors/canvas';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { ItemLinks } from '@/editors/links/panel';

/** 패널 제목 아래 한 줄(종류 · 놓인 곳, 화면 경로) */
export function PanelSummary({ children }: { children: ReactNode }) {
  return (
    <p className="truncate px-4 pt-3 pb-3 text-body-sm text-text-tertiary">
      {children}
    </p>
  );
}

const RELATED_TITLE = '관련 요구사항 · 정책';

/**
 * 관련 요구사항 · 정책(9절 · TR-3): 이 화면 · 요소의 연결 절. 다른 문서에서 이 화면 · 요소로 단 근거 행도 함께
 * 보이고 누르면 그 행으로 간다
 */
export function RelatedSection({ nodeId }: { nodeId: string }) {
  const { doc, undoOrigin } = useScreenPanel();
  return (
    <section
      aria-label={RELATED_TITLE}
      className="border-t border-border-subtle"
    >
      <h3 className={`${PANEL_SECTION_TITLE} px-4 pt-4`}>{RELATED_TITLE}</h3>
      <ItemLinks doc={doc} source={nodeId} undoOrigin={undoOrigin} />
    </section>
  );
}

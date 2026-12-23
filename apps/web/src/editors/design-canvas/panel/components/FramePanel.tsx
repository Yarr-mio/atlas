import type { ScreenNodeView } from '@polaris/doc-model';
import { FrameDescriptionSection } from '@/editors/design-canvas/panel/components/DescriptionSections';
import { FrameFields } from '@/editors/design-canvas/panel/components/FrameFields';
import {
  PanelSummary,
  RelatedSection,
} from '@/editors/design-canvas/panel/components/PanelSections';
import { screenTitle } from '@/editors/design-canvas/lib/node-title';
import { LinkedSpecSection } from '@/editors/design-canvas/panel/linked-spec';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import { DevSection } from '@/editors/links/panel';
import { RightPanel } from '@/shared/right-panel';

export interface FramePanelProps {
  frame: ScreenNodeView;
  onClose: () => void;
}

/**
 * 최상위 프레임 패널(CV-31 · C05-1 · C10): 화면 이름 · 경로 → 개발 → 프레임 속성 → 화면 디스크립션 →
 * 관련 요구사항 · 정책 → 접힌 연결 명세
 */
export function FramePanel({ frame, onClose }: FramePanelProps) {
  const { doc, undoOrigin } = useScreenPanel();
  return (
    <RightPanel title={screenTitle(frame)} onClose={onClose}>
      <PanelSummary>프레임 · {frame.screenPath || '경로 없음'}</PanelSummary>
      <DevSection
        key={`dev-${frame.id}`}
        doc={doc}
        undoOrigin={undoOrigin}
        itemKey={frame.id}
      />
      <FrameFields frame={frame} />
      <FrameDescriptionSection key={frame.id} frame={frame} />
      <RelatedSection nodeId={frame.id} />
      <LinkedSpecSection node={frame} />
    </RightPanel>
  );
}

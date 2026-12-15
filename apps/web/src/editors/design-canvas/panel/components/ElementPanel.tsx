import {
  SCREEN_NODE_LABEL,
  type ScreenNodeView,
  screenFrameOf,
} from '@polaris/doc-model';
import { ClickActionSection } from '@/editors/design-canvas/panel/components/ClickActionSection';
import { ElementDesignSection } from '@/editors/design-canvas/panel/components/ElementDesignSection';
import {
  PanelSummary,
  PendingLinkSpec,
  PendingRelated,
  PendingSection,
} from '@/editors/design-canvas/panel/components/PanelSections';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import {
  elementTitle,
  screenTitle,
} from '@/editors/design-canvas/panel/lib/screen-title';
import { RightPanel } from '@/shared/right-panel';

export interface ElementPanelProps {
  node: ScreenNodeView;
  onClose: () => void;
}

/**
 * 요소 패널(CV-30 · C05): 이름 · 종류 → 디스크립션 → 관련 요구사항 · 정책 → 디자인 속성 · 클릭 동작 → 접힌 연결 명세.
 * 개발 절은 없다
 */
export function ElementPanel({ node, onClose }: ElementPanelProps) {
  const { nodes } = useScreenPanel();
  const frame = screenFrameOf(nodes, node.id);
  return (
    <RightPanel title={elementTitle(node)} onClose={onClose}>
      <PanelSummary>
        {SCREEN_NODE_LABEL[node.type]} ·{' '}
        {frame ? `${screenTitle(frame)} 안` : '프레임 밖'}
      </PanelSummary>
      <PendingSection
        title="디스크립션"
        note="이 요소의 디스크립션이 없습니다."
      />
      <PendingRelated />
      <ElementDesignSection node={node} />
      <ClickActionSection node={node} />
      <PendingLinkSpec />
    </RightPanel>
  );
}

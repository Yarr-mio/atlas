import {
  SCREEN_NODE_LABEL,
  type ScreenNodeView,
  screenFrameOf,
} from '@polaris/doc-model';
import { ElementDescriptionSection } from '@/editors/design-canvas/panel/components/DescriptionSections';
import { ClickActionSection } from '@/editors/design-canvas/panel/components/ClickActionSection';
import { ElementDesignSection } from '@/editors/design-canvas/panel/components/ElementDesignSection';
import {
  PanelSummary,
  RelatedSection,
} from '@/editors/design-canvas/panel/components/PanelSections';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';
import {
  elementTitle,
  screenTitle,
} from '@/editors/design-canvas/lib/node-title';
import { LinkedSpecSection } from '@/editors/design-canvas/panel/linked-spec';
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
      <ElementDescriptionSection key={node.id} node={node} />
      <RelatedSection nodeId={node.id} />
      <ElementDesignSection node={node} />
      <ClickActionSection node={node} />
      <LinkedSpecSection node={node} />
    </RightPanel>
  );
}

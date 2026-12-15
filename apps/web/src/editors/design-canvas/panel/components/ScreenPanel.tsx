import type { ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { ElementPanel } from '@/editors/design-canvas/panel/components/ElementPanel';
import { FramePanel } from '@/editors/design-canvas/panel/components/FramePanel';

export interface ScreenPanelProps {
  node: ScreenNodeView;
  onClose: () => void;
}

/** 고른 레이어의 오른쪽 패널: 최상위 프레임(화면)이면 프레임 패널, 나머지(프레임 안 프레임 포함)는 요소 패널 */
export function ScreenPanel({ node, onClose }: ScreenPanelProps) {
  return node.type === ScreenNodeType.enum.frame && node.parent === null ? (
    <FramePanel frame={node} onClose={onClose} />
  ) : (
    <ElementPanel node={node} onClose={onClose} />
  );
}

import { ArrowPanel } from '@/editors/architecture/components/ArrowPanel';
import { NodePanel } from '@/editors/architecture/components/NodePanel';
import { useArchitectureEditor } from '@/editors/architecture/hooks/architecture-context';
import { useFollowFocus } from '@/editors/canvas';

export interface ArchitecturePanelsProps {
  selectedId: string | null;
  focusItemId: string | null;
  onClose: () => void;
}

/** 오른쪽 패널: 고른 노드나 화살표의 속성. Canvas 안에서 그린다 */
export function ArchitecturePanels({
  selectedId,
  focusItemId,
  onClose,
}: ArchitecturePanelsProps) {
  const { nodes, view } = useArchitectureEditor();
  useFollowFocus(focusItemId);
  const node = nodes.get(selectedId ?? '');
  if (node) {
    return <NodePanel key={node.id} node={node} onClose={onClose} />;
  }
  const arrow = view.arrows.find(({ id }) => id === selectedId);
  return arrow ? (
    <ArrowPanel key={arrow.id} arrow={arrow} onClose={onClose} />
  ) : null;
}

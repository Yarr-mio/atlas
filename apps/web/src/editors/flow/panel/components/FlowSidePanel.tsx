import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import {
  onlySelected,
  useFlowSelectionContext,
} from '@/editors/flow/hooks/flow-selection-context';
import { EdgePanel } from '@/editors/flow/panel/components/EdgePanel';
import { StepPanel } from '@/editors/flow/panel/components/StepPanel';

/** 하나만 고른 단계 · 연결선의 오른쪽 패널. 아무것도 안 고르거나 여러 개면 닫힌다 */
export function FlowSidePanel() {
  const { steps, edges } = useFlowEditor();
  const { selectedIds } = useFlowSelectionContext();
  const id = onlySelected(selectedIds);
  const step = id === undefined ? undefined : steps.get(id);
  if (step) {
    return <StepPanel key={step.id} step={step} />;
  }
  const edge = edges.find((each) => each.id === id);
  return edge ? <EdgePanel key={edge.id} edge={edge} /> : null;
}

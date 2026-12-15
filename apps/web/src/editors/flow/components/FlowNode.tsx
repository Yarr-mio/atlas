import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import { FlowNoteNode } from '@/editors/flow/components/FlowNoteNode';
import { FlowStepNode } from '@/editors/flow/components/FlowStepNode';

/** 캔버스 노드 하나: 단계 또는 텍스트 · 메모 */
export function FlowNode({ id }: { id: string }) {
  const { steps, notes } = useFlowEditor();
  const step = steps.get(id);
  if (step) {
    return <FlowStepNode step={step} />;
  }
  const note = notes.get(id);
  return note ? <FlowNoteNode note={note} /> : null;
}

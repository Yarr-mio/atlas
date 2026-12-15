import { FLOW_STEP_LABEL, type FlowStepView } from '@polaris/doc-model';
import { NodeToolbar, Position } from '@xyflow/react';
import { Spline, Trash2 } from 'lucide-react';
import { TOOL_ICON } from '@/editors/flow/components/flow-tool-icons';
import {
  onlySelected,
  useFlowSelectionContext,
} from '@/editors/flow/hooks/flow-selection-context';
import { Button, IconButton } from '@/ui';

/** 단계와 막대 사이 틈(px) */
const BAR_GAP = 12;

/** 하나만 고른 단계 옆 작은 막대(FL+4): 단계 이름 · `이 단계에서 연결` · 삭제 */
export function StepBar({ step }: { step: FlowStepView }) {
  const { selectedIds, connectFrom, requestDelete } = useFlowSelectionContext();
  return (
    <NodeToolbar
      isVisible={onlySelected(selectedIds) === step.id}
      position={Position.Top}
      offset={BAR_GAP}
    >
      <div
        role="toolbar"
        aria-label="단계 막대"
        className="nodrag nopan flex items-center gap-1 rounded-card border border-border-subtle bg-surface p-1 shadow-popover"
      >
        <span className="flex max-w-40 items-center gap-1.5 px-1.5 text-body-sm font-medium text-text [&_svg]:size-4 [&_svg]:shrink-0">
          {TOOL_ICON[step.stepType]}
          <span className="truncate">
            {step.title === '' ? FLOW_STEP_LABEL[step.stepType] : step.title}
          </span>
        </span>
        <span aria-hidden className="h-5 w-px bg-border" />
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Spline />}
          onClick={() => connectFrom(step.id)}
        >
          이 단계에서 연결
        </Button>
        <IconButton
          variant="ghost"
          size="sm"
          label="단계 삭제"
          icon={<Trash2 />}
          className="text-text-danger"
          onClick={requestDelete}
        />
      </div>
    </NodeToolbar>
  );
}

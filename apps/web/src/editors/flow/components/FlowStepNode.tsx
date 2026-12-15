import { FLOW_STEP_LABEL, type FlowStepView } from '@polaris/doc-model';
import {
  CANVAS_DRAG_HANDLE_CLASS,
  CanvasDropZone,
  CanvasHandle,
  CanvasHandleSide,
} from '@/editors/canvas';
import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import { FlowPlaceTool } from '@/editors/flow/lib/flow-tools';
import { LabelEditor } from '@/editors/flow/components/LabelEditor';
import { StepBar } from '@/editors/flow/components/StepBar';
import { StepShape } from '@/editors/flow/components/StepShape';
import { flowWebFont, textStyle } from '@/editors/flow/lib/step-design-style';
import { useWebFont } from '@/shared/fonts';
import { cx } from '@/ui';

const SIDE_LABEL: Readonly<Record<CanvasHandleSide, string>> = {
  [CanvasHandleSide.Top]: '위',
  [CanvasHandleSide.Right]: '오른쪽',
  [CanvasHandleSide.Bottom]: '아래',
  [CanvasHandleSide.Left]: '왼쪽',
};

const SIDES = Object.values(CanvasHandleSide);

/** 단계 몸통 전체를 덮는 놓는 자리의 연결점 id. 연결선은 두 단계 id만 남기므로 끝으로 읽지 않는다 */
const STEP_DROP_HANDLE = 'drop';

/**
 * 단계(FL-4 · 6 · 7): 유형 도형 + 이름 + 네 변 연결점. 더블클릭하면 이름을 그 자리에서 고친다.
 * 끄는 선은 연결점이 아니라 몸통 어디에 놓아도 이 단계로 잇는다(놓는 자리는 연결점보다 아래 층).
 * 연결선 도구를 고른 동안에는 누르면 출발 · 도착으로 고른다
 */
export function FlowStepNode({ step }: { step: FlowStepView }) {
  const { tool, editing, startEditing, finishEditing } = useFlowEditor();
  const { connectorStart, pickConnector } = useFlowEditor();
  useWebFont(flowWebFont(step.design.font));
  const isEditing = editing?.id === step.id;
  const name = step.title === '' ? FLOW_STEP_LABEL[step.stepType] : step.title;
  return (
    <div
      role="group"
      aria-label={`${name} 단계`}
      style={{ width: step.width, height: step.height }}
      onDoubleClick={() => startEditing({ id: step.id })}
      onClick={() => tool === FlowPlaceTool.Connector && pickConnector(step.id)}
      className={cx(CANVAS_DRAG_HANDLE_CLASS, 'flow-step relative')}
    >
      <StepShape
        stepType={step.stepType}
        width={step.width}
        height={step.height}
        highlighted={connectorStart === step.id}
        design={step.design}
      />
      <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-body-sm font-medium whitespace-pre-wrap text-text">
        {isEditing ? (
          <LabelEditor
            label="단계 이름"
            initial={editing.initial ?? step.title}
            onDone={finishEditing}
            selectAll={editing.initial === undefined}
            className="w-full text-center"
          />
        ) : (
          <span className="w-full" style={textStyle(step.design)}>
            {step.title}
          </span>
        )}
      </div>
      <CanvasDropZone id={STEP_DROP_HANDLE} />
      {SIDES.map((side) => (
        <CanvasHandle
          key={side}
          id={side}
          side={side}
          label={`${name} ${SIDE_LABEL[side]} 연결점`}
        />
      ))}
      <StepBar step={step} />
    </div>
  );
}

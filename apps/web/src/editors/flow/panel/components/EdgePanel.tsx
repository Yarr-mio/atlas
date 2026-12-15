import {
  FLOW_STEP_LABEL,
  type FlowEdgeView,
  type FlowStepView,
  setFlowEdgeEnds,
  setFlowEdgeRoute,
  setFlowLabel,
} from '@polaris/doc-model';
import { FlowEdgeRoute } from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import { useFlowSelectionContext } from '@/editors/flow/hooks/flow-selection-context';
import { RightPanel } from '@/shared/right-panel';
import { Button, Input, Select } from '@/ui';

const HELP = 'text-caption text-text-tertiary';

const ROUTE_LABEL: Readonly<Record<FlowEdgeRoute, string>> = {
  orthogonal: '자동 직각',
  horizontal: '가로 우선',
  vertical: '세로 우선',
  smooth: '부드러운 선',
};
const ROUTE_OPTIONS = FlowEdgeRoute.options.map((value) => ({
  value,
  label: ROUTE_LABEL[value],
}));

const stepName = (step: FlowStepView) =>
  step.title === '' ? FLOW_STEP_LABEL[step.stepType] : step.title;

/** 그 흐름의 단계 가운데 다른 끝(except)을 뺀 목록. 같은 단계를 둘 다 고를 수 없다 */
function stepOptions(steps: ReadonlyMap<string, FlowStepView>, except: string) {
  return [...steps.values()]
    .filter((step) => step.id !== except)
    .map((step) => ({ value: step.id, label: stepName(step) }));
}

/** 연결선 오른쪽 패널(FL-9 · C09): 텍스트(실시간) · 경로 · 출발 · 도착 · 삭제 */
export function EdgePanel({ edge }: { edge: FlowEdgeView }) {
  const { doc, undoOrigin, steps } = useFlowEditor();
  const { clear, requestDelete } = useFlowSelectionContext();
  const setEnds = (ends: { from: string; to: string }) =>
    setFlowEdgeEnds(doc, edge.id, ends, undoOrigin);
  return (
    <RightPanel title="연결선 속성" onClose={clear}>
      <div className="flex flex-col gap-4 p-4">
        <Input
          label="연결선 텍스트"
          value={edge.title}
          placeholder="비우면 선에 글자가 없습니다"
          onChange={(event) =>
            setFlowLabel(doc, edge.id, event.target.value, undoOrigin)
          }
        />
        <div className="flex flex-col gap-1.5">
          <Select
            label="연결선 설정"
            value={edge.route}
            options={ROUTE_OPTIONS}
            onChange={(route) =>
              setFlowEdgeRoute(doc, edge.id, route, undoOrigin)
            }
          />
          <p className={HELP}>
            자동 직각(기본) · 가로 우선 · 세로 우선 · 부드러운 선
          </p>
        </div>
        <Select
          label="출발 단계"
          value={edge.from}
          options={stepOptions(steps, edge.to)}
          onChange={(from) => setEnds({ from, to: edge.to })}
        />
        <div className="flex flex-col gap-1.5">
          <Select
            label="도착 단계"
            value={edge.to}
            options={stepOptions(steps, edge.from)}
            onChange={(to) => setEnds({ from: edge.from, to })}
          />
          <p className={HELP}>
            출발 · 도착 목록에는 이 흐름의 단계만 나온다. 같은 단계를 출발과
            도착으로 고를 수 없다.
          </p>
        </div>
      </div>
      <div className="border-t border-border-subtle p-4">
        <Button
          variant="danger"
          leadingIcon={<Trash2 />}
          onClick={requestDelete}
        >
          연결선 삭제
        </Button>
      </div>
    </RightPanel>
  );
}

import {
  FLOW_STEP_LABEL,
  type FlowStepView,
  setFlowLabel,
  setFlowStepType,
} from '@polaris/doc-model';
import { FlowStepType } from '@polaris/schema';
import { ExternalLink, ListTree, Plus, Spline, Trash2 } from 'lucide-react';
import { PANEL_SECTION, PANEL_SECTION_TITLE } from '@/editors/canvas';
import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import { useFlowSelectionContext } from '@/editors/flow/hooks/flow-selection-context';
import { StepDesignSection } from '@/editors/flow/panel/components/StepDesignSection';
import { RightPanel } from '@/shared/right-panel';
import { Button, Input, Select } from '@/ui';

const NOT_LINKED = 'none';
const NO_LINK = [{ value: NOT_LINKED, label: '연결 없음' }];
const STEP_TYPE_OPTIONS = FlowStepType.options.map((value) => ({
  value,
  label: FLOW_STEP_LABEL[value],
}));

/** 관련 요구사항 · 정책(9절): W08-03이 채운다. 지금은 자리만 */
function RelatedSection() {
  return (
    <section className={PANEL_SECTION}>
      <p className="text-body-sm text-text-tertiary">
        연결된 요구사항 · 정책이 없습니다.
      </p>
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<Plus />}
        disabled
        className="self-start"
      >
        연결 추가
      </Button>
    </section>
  );
}

/** 단계 속성: 이름(실시간) · 유형 · 연결할 화면 · 요소 · 연결 명세 열기(SP-11, 화면 연결 W08 전까지 꺼 둠) */
function StepFields({ step }: { step: FlowStepView }) {
  const { doc, undoOrigin } = useFlowEditor();
  return (
    <section className={PANEL_SECTION}>
      <h3 className={PANEL_SECTION_TITLE}>단계 속성</h3>
      <Input
        label="단계 이름"
        value={step.title}
        onChange={(event) =>
          setFlowLabel(doc, step.id, event.target.value, undoOrigin)
        }
      />
      <Select
        label="단계 유형"
        value={step.stepType}
        options={STEP_TYPE_OPTIONS}
        onChange={(stepType) =>
          setFlowStepType(doc, step.id, stepType, undoOrigin)
        }
      />
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Select
            label="연결할 화면"
            value={NOT_LINKED}
            options={NO_LINK}
            onChange={() => undefined}
            disabled
          />
        </div>
        <Button variant="secondary" leadingIcon={<ExternalLink />} disabled>
          화면 열기
        </Button>
      </div>
      <Select
        label="연결할 요소"
        value={NOT_LINKED}
        options={NO_LINK}
        onChange={() => undefined}
        disabled
      />
      {/* SP-11: 연결한 화면 · 요소가 생기면(W08) 디자인 캔버스 ?view=canvas&spec=<노드>로 연다 */}
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<ListTree />}
        disabled
        className="self-start"
      >
        연결 명세 열기
      </Button>
    </section>
  );
}

/** 단계 오른쪽 패널(FL-8 · C04) */
export function StepPanel({ step }: { step: FlowStepView }) {
  const { clear, connectFrom, requestDelete } = useFlowSelectionContext();
  return (
    <RightPanel title="관련 요구사항 · 정책" onClose={clear}>
      <RelatedSection />
      <StepFields step={step} />
      <StepDesignSection step={step} />
      <div className="flex flex-wrap gap-2 border-t border-border-subtle p-4">
        <Button
          variant="secondary"
          leadingIcon={<Spline />}
          onClick={() => connectFrom(step.id)}
        >
          이 단계에서 연결
        </Button>
        <Button
          variant="danger"
          leadingIcon={<Trash2 />}
          onClick={requestDelete}
        >
          단계 삭제
        </Button>
      </div>
    </RightPanel>
  );
}

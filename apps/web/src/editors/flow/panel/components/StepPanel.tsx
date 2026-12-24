import {
  FLOW_STEP_LABEL,
  type FlowStepView,
  setFlowLabel,
  setFlowStepType,
} from '@polaris/doc-model';
import { FlowStepType, PlanningKind } from '@polaris/schema';
import { ExternalLink, ListTree, Spline, Trash2 } from 'lucide-react';
import { PANEL_SECTION, PANEL_SECTION_TITLE } from '@/editors/canvas';
import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';
import { useFlowLinks } from '@/editors/flow/hooks/flow-links-context';
import { useFlowSelectionContext } from '@/editors/flow/hooks/flow-selection-context';
import { useStepScreens } from '@/editors/flow/panel/hooks/use-step-screens';
import { StepDesignSection } from '@/editors/flow/panel/components/StepDesignSection';
import {
  LinkSource,
  LinkSourceSummary,
  type ScreenSlotState,
  useFollow,
} from '@/editors/links';
import { ItemLinks } from '@/editors/links/panel';
import { RightPanel } from '@/shared/right-panel';
import { Button, Input, Select, type SelectOption } from '@/ui';

const NOT_LINKED = '';
const NOT_LINKED_LABEL = '연결 없음';
const SOURCE_KIND = '흐름 단계';
/** FL-12: 연결 대상이 사라졌을 때 칸 글자와 안내 */
const DELETED_SCREEN = '삭제된 화면';
const DELETED_ELEMENT = '찾을 수 없는 요소';
const SCREEN_GONE = '연결한 화면이 삭제되었습니다';
const ELEMENT_GONE = '연결한 요소를 찾을 수 없습니다';
const STEP_TYPE_OPTIONS = FlowStepType.options.map((value) => ({
  value,
  label: FLOW_STEP_LABEL[value],
}));

/** 관련 요구사항 · 정책(9절 · C04): 출발 단계 한 줄과 공통 연결 절 */
function RelatedSection({ step }: { step: FlowStepView }) {
  const { doc, undoOrigin } = useFlowEditor();
  const { flowLabel } = useFlowLinks();
  return (
    <>
      <LinkSourceSummary
        kind={SOURCE_KIND}
        name={[flowLabel, step.title].filter(Boolean).join(' · ')}
      />
      <ItemLinks doc={doc} source={step.id} undoOrigin={undoOrigin} />
    </>
  );
}

interface SlotChoice {
  id: string;
  label: string;
}

/** 칸 고르기 목록: 연결 없음 · (끊긴 대상) · 고를 수 있는 것 */
function slotOptions(
  slot: ScreenSlotState,
  choices: readonly SlotChoice[],
  deletedLabel: string,
): SelectOption<string>[] {
  const { linked } = slot;
  return [
    { value: NOT_LINKED, label: NOT_LINKED_LABEL },
    ...(linked && !linked.live
      ? [{ value: linked.id, label: deletedLabel }]
      : []),
    ...choices.map((choice) => ({ value: choice.id, label: choice.label })),
  ];
}

/** 대상이 사라진 칸의 안내(FL-12). 다시 고르면 사라진다 */
function GoneNotice({ slot, text }: { slot: ScreenSlotState; text: string }) {
  return slot.linked && !slot.linked.live ? (
    <p role="status" className="text-caption text-text-danger">
      {text}
    </p>
  ) : null;
}

/**
 * 연결할 화면 · 요소(FL-8 · FL-12 · AC-PE-08): 화면 설계의 화면 하나와 그 안 요소 하나를 잇는다. `화면 열기`는
 * 원본 화면으로 가고, `연결 명세 열기`(SP-11)는 디자인 캔버스에서 요소(없으면 화면)의 연결 명세를 펼친다
 */
function ScreenFields({ step }: { step: FlowStepView }) {
  const { screens, openSpec } = useFlowLinks();
  const links = useStepScreens(step.id);
  const { screen, element, liveScreen, specTarget } = links;
  return (
    <>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Select
            label="연결할 화면"
            value={screen.linked?.id ?? NOT_LINKED}
            options={slotOptions(
              screen,
              screens?.screens ?? [],
              DELETED_SCREEN,
            )}
            onChange={links.chooseScreen}
            disabled={!screens}
          />
        </div>
        <OpenScreenButton screenId={liveScreen} />
      </div>
      <GoneNotice slot={screen} text={SCREEN_GONE} />
      <Select
        label="연결할 요소"
        value={element.linked?.id ?? NOT_LINKED}
        options={slotOptions(element, links.elements, DELETED_ELEMENT)}
        onChange={(value) => element.choose(value || null)}
        disabled={liveScreen === null}
      />
      <GoneNotice slot={element} text={ELEMENT_GONE} />
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<ListTree />}
        disabled={!openSpec || specTarget === null}
        className="self-start"
        onClick={() => specTarget && openSpec?.(specTarget)}
      >
        연결 명세 열기
      </Button>
    </>
  );
}

/** `화면 열기`: 연결한 화면을 디자인 캔버스에서 고른다 */
function OpenScreenButton({ screenId }: { screenId: string | null }) {
  const follow = useFollow();
  return (
    <Button
      variant="secondary"
      leadingIcon={<ExternalLink />}
      disabled={!follow || screenId === null}
      onClick={() =>
        screenId &&
        follow?.({ documentKind: PlanningKind.enum.screens, itemKey: screenId })
      }
    >
      화면 열기
    </Button>
  );
}

/** 단계 속성: 이름(실시간) · 유형 · 연결할 화면 · 요소 · 연결 명세 열기 */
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
      <ScreenFields step={step} />
    </section>
  );
}

/** 단계 오른쪽 패널(FL-8 · C04) */
export function StepPanel({ step }: { step: FlowStepView }) {
  const { clear, connectFrom, requestDelete } = useFlowSelectionContext();
  return (
    <LinkSource itemId={step.id}>
      <RightPanel title="관련 요구사항 · 정책" onClose={clear}>
        <RelatedSection step={step} />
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
    </LinkSource>
  );
}

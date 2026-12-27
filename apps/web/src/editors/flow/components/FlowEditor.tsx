import '@/editors/flow/components/flow-editor.css';
import {
  deleteFlow,
  type FlowCanvasView,
  type FlowInfo,
  flowLabel,
  type FlowView,
  selectFlowOf,
  updateFlowInfo,
} from '@polaris/doc-model';
import { useCallback, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import { Canvas } from '@/editors/canvas';
import { DeleteSelectionDialog } from '@/editors/flow/components/DeleteSelectionDialog';
import { isEmptyFlow } from '@/editors/flow/lib/empty-flow';
import { FlowEditorContext } from '@/editors/flow/hooks/flow-editor-context';
import { FlowLinksContext } from '@/editors/flow/hooks/flow-links-context';
import { FlowSelectionContext } from '@/editors/flow/hooks/flow-selection-context';
import { FlowSidePanel } from '@/editors/flow/panel/components/FlowSidePanel';
import { FlowInfoDialog } from '@/editors/flow/components/FlowInfoDialog';
import { FlowNode } from '@/editors/flow/components/FlowNode';
import {
  FlowPicker,
  type FlowPickerProps,
} from '@/editors/flow/components/FlowPicker';
import {
  FlowToolbar,
  type FlowToolbarProps,
} from '@/editors/flow/components/FlowToolbar';
import { SelectionBar } from '@/editors/flow/components/SelectionBar';
import { useFlowCanvas } from '@/editors/flow/hooks/use-flow-canvas';
import { useFlowChoice } from '@/editors/flow/hooks/use-flow-choice';
import { StartUpperThird } from '@/editors/flow/hooks/use-start-upper-third';
import type { FollowRequest, ScreenSource } from '@/editors/links';
import type { UndoOrigin } from '@/shared/undo';

export interface FlowEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 같은 프로젝트 화면 설계의 화면 · 요소(FL-8 연결할 화면 · 요소). 없으면 그 칸을 끈다 */
  screens?: ScreenSource | null;
  /** 연결 따라가기로 고를 단계(TR-2) */
  follow?: FollowRequest;
  /** 디자인 캔버스에서 그 화면 · 요소의 연결 명세를 연다(SP-11). 없으면 버튼을 끈다 */
  onOpenSpec?: (nodeId: string) => void;
}

const EMPTY_HINT = '아래 도구 모음에서 단계를 골라 캔버스에 놓으세요';
/** 여러 개 선택 막대는 둘 이상 골랐을 때 보인다 */
const MULTI_SELECTION = 2;

const renderNode = (id: string) => <FlowNode id={id} />;

interface FlowCanvasProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 따라와 고를 단계. 캔버스를 그릴 때 한 번 고른다 */
  arrived: FollowRequest | undefined;
  flow: FlowView;
  flows: readonly FlowView[];
  onChoose: (id: string) => void;
  onAdd: () => void;
}

/** 흐름 정보 창 열기 · 저장 · 흐름 삭제(FL-2) */
function useFlowInfo(doc: Y.Doc, undoOrigin: UndoOrigin, flowId: string) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const save = useCallback(
    (info: FlowInfo) => {
      updateFlowInfo(doc, flowId, info, undoOrigin);
      setOpen(false);
    },
    [doc, flowId, undoOrigin],
  );
  const remove = useCallback(() => {
    deleteFlow(doc, flowId, undoOrigin);
    setOpen(false);
  }, [doc, flowId, undoOrigin]);
  return { open, show: () => setOpen(true), close, save, remove };
}

interface FlowPanelsProps {
  picker: FlowPickerProps;
  empty: boolean;
  selectedCount: number;
  onDeleteSelection: () => void;
  toolbar: FlowToolbarProps;
}

/** 캔버스 위 막대: 흐름 고르기(왼쪽 위) · 여러 개 선택(위 가운데) · 도구 모음(아래 가운데). 빈 흐름 첫 화면 자리도 잡는다 */
function FlowPanels({
  picker,
  empty,
  selectedCount,
  onDeleteSelection,
  toolbar,
}: FlowPanelsProps) {
  return (
    <>
      <StartUpperThird empty={empty} />
      <FlowPicker {...picker} />
      {selectedCount >= MULTI_SELECTION && (
        <SelectionBar count={selectedCount} onDelete={onDeleteSelection} />
      )}
      <FlowToolbar {...toolbar} />
    </>
  );
}

/** 시작 단계 하나뿐인 빈 흐름의 안내(C24). `시작` 단계(위쪽 3분의 1) 아래에 둔다 */
function EmptyHint({ canvas }: { canvas: FlowCanvasView }) {
  if (!isEmptyFlow(canvas)) {
    return null;
  }
  return (
    <p className="pointer-events-none absolute inset-x-0 top-1/3 mt-10 text-center text-body-sm text-text-secondary">
      {EMPTY_HINT}
    </p>
  );
}

interface FlowDialogsProps {
  info: ReturnType<typeof useFlowInfo>;
  flow: FlowView;
  canDelete: boolean;
  deletion: ReturnType<typeof useFlowCanvas>['deletion'];
}

/** 흐름 정보 창(FL-2) · 선택 삭제 확인 창(FL-11) */
function FlowDialogs({ info, flow, canDelete, deletion }: FlowDialogsProps) {
  return (
    <>
      <FlowInfoDialog
        flow={info.open ? flow : null}
        canDelete={canDelete}
        onClose={info.close}
        onSave={info.save}
        onDelete={info.remove}
      />
      <DeleteSelectionDialog
        open={deletion.asking}
        onClose={deletion.cancel}
        onConfirm={deletion.confirm}
      />
    </>
  );
}

/** 고른 흐름 하나의 캔버스. 흐름을 바꾸면 새로 그려 맞춤 보기로 연다 */
function FlowCanvas({
  doc,
  undoOrigin,
  arrived,
  flow,
  flows,
  onChoose,
  onAdd,
}: FlowCanvasProps) {
  const scope = useRef<HTMLDivElement>(null);
  const input = { doc, undoOrigin, flowId: flow.id, scope, arrived };
  const state = useFlowCanvas(input);
  const info = useFlowInfo(doc, undoOrigin, flow.id);
  const { steps, edges } = state.canvas;
  return (
    <FlowEditorContext value={state.context}>
      <FlowSelectionContext value={state.selectionContext}>
        <div
          ref={scope}
          className="flow-canvas relative h-full"
          {...state.wrapperProps}
        >
          <Canvas
            doc={doc}
            renderNode={renderNode}
            count={`단계 ${steps.length} · 연결선 ${edges.length}`}
            origin={undoOrigin}
            viewRef={state.viewRef}
            pointerPage={flow.id}
            keepSelectionVisible
            {...state.canvasProps}
            panels={
              <FlowPanels
                picker={{
                  flows,
                  currentId: flow.id,
                  onChoose,
                  onInfo: info.show,
                  onAdd,
                }}
                empty={isEmptyFlow(state.canvas)}
                selectedCount={state.selectedNodeCount}
                onDeleteSelection={state.deletion.request}
                toolbar={{ tool: state.tool, onTool: state.chooseTool }}
              />
            }
          />
          <EmptyHint canvas={state.canvas} />
        </div>
        <FlowDialogs
          info={info}
          flow={flow}
          canDelete={flows.length > 1}
          deletion={state.deletion}
        />
        <FlowSidePanel />
      </FlowSelectionContext>
    </FlowEditorContext>
  );
}

/**
 * 연결을 따라 도착하면(TR-2) 그 단계가 든 흐름으로 바꾸고 단계를 고를 요청을 남긴다. 새 요청마다 한 번.
 * 흐름을 손으로 바꾸면 요청을 지운다
 */
function useFlowArrival(
  doc: Y.Doc,
  follow: FollowRequest | undefined,
  choose: (id: string) => void,
) {
  const [handled, setHandled] = useState<FollowRequest>();
  const [arrived, setArrived] = useState<FollowRequest>();
  if (follow && follow !== handled) {
    setHandled(follow);
    const flowId = selectFlowOf(doc, follow.itemId);
    if (flowId) {
      choose(flowId);
      setArrived(follow);
    }
  }
  const chooseByHand = useCallback(
    (id: string) => {
      setArrived(undefined);
      choose(id);
    },
    [choose],
  );
  return { arrived, choose: chooseByHand };
}

/** 사용자 흐름 편집기(FL-1~15): 공통 캔버스 위 흐름 하나씩 */
export function FlowEditor({
  doc,
  undoOrigin,
  screens = null,
  follow,
  onOpenSpec,
}: FlowEditorProps) {
  const { flows, current, choose, addNew } = useFlowChoice(doc, undoOrigin);
  const arrival = useFlowArrival(doc, follow, choose);
  const label = current ? flowLabel(current) : '';
  const links = useMemo(
    () => ({ screens, openSpec: onOpenSpec ?? null, flowLabel: label }),
    [screens, onOpenSpec, label],
  );
  if (!current) {
    return null;
  }
  return (
    <FlowLinksContext value={links}>
      <FlowCanvas
        key={current.id}
        doc={doc}
        undoOrigin={undoOrigin}
        arrived={arrival.arrived}
        flow={current}
        flows={flows}
        onChoose={arrival.choose}
        onAdd={addNew}
      />
    </FlowLinksContext>
  );
}

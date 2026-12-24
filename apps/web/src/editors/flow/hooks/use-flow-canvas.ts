import {
  addFlowEdge,
  canConnectFlowSteps,
  type FlowCanvasView,
  type FlowNoteView,
  type FlowStepView,
  selectFlowCanvas,
  selectFlowNodes,
} from '@polaris/doc-model';
import { type RefObject, useCallback, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { type CanvasConnection, CanvasPointerTool } from '@/editors/canvas';
import type { FlowEditorContextValue } from '@/editors/flow/hooks/flow-editor-context';
import type { FlowSelectionContextValue } from '@/editors/flow/hooks/flow-selection-context';
import type { FollowRequest } from '@/editors/links';
import {
  FlowPlaceTool,
  FlowPointerTool,
  type FlowTool,
} from '@/editors/flow/lib/flow-tools';
import { useFlowConnector } from '@/editors/flow/hooks/use-flow-connector';
import { useFlowEdgeEdit } from '@/editors/flow/hooks/use-flow-edge-edit';
import { useFlowEdges } from '@/editors/flow/hooks/use-flow-edges';
import { useFlowEditing } from '@/editors/flow/hooks/use-flow-editing';
import { useFlowInteractions } from '@/editors/flow/hooks/use-flow-interactions';
import { useFlowSelection } from '@/editors/flow/hooks/use-flow-selection';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface FlowCanvasInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  flowId: string;
  scope: RefObject<HTMLDivElement | null>;
  /** 따라와 고를 단계(TR-2). 새 요청마다 한 번 고른다 */
  arrived?: FollowRequest | undefined;
}

interface FlowContent {
  canvas: FlowCanvasView;
  steps: ReadonlyMap<string, FlowStepView>;
  notes: ReadonlyMap<string, FlowNoteView>;
  selectNodes: (doc: Y.Doc) => ReturnType<typeof selectFlowNodes>;
}

/** 흐름 하나의 문서 내용(단계 · 연결선 · 텍스트 · 메모)과 그 캔버스 노드 */
function useFlowContent(doc: Y.Doc, flowId: string): FlowContent {
  const selectCanvas = useCallback(
    (d: Y.Doc) => selectFlowCanvas(d, flowId),
    [flowId],
  );
  const selectNodes = useCallback(
    (d: Y.Doc) => selectFlowNodes(d, flowId),
    [flowId],
  );
  const canvas = useDocSelector(doc, selectCanvas);
  const steps = useMemo(
    () => new Map(canvas.steps.map((step) => [step.id, step])),
    [canvas.steps],
  );
  const notes = useMemo(
    () => new Map(canvas.notes.map((note) => [note.id, note])),
    [canvas.notes],
  );
  return { canvas, steps, notes, selectNodes };
}

/** 연결점 끌기(FL-7): 같은 흐름의 다른 단계로만 잇고, 만든 선을 고른다 */
function useFlowConnect(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  select: (id: string) => void,
) {
  const onConnect = useCallback(
    ({ source, target }: CanvasConnection) => {
      const id = addFlowEdge(doc, source, target, undoOrigin);
      if (id) {
        select(id);
      }
    },
    [doc, undoOrigin, select],
  );
  const isValidConnection = useCallback(
    ({ source, target }: CanvasConnection) =>
      canConnectFlowSteps(doc, source, target),
    [doc],
  );
  return { onConnect, isValidConnection };
}

export type FlowTools = ReturnType<typeof useFlowTool>;

/** 도구 상태. 도구를 바꾸면 연결선 도구의 출발 고르기를 푼다 */
function useFlowTool(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  select: (id: string) => void,
) {
  const [tool, setTool] = useState<FlowTool>(FlowPointerTool.Select);
  const afterConnect = useCallback(
    (id: string) => {
      select(id);
      setTool(FlowPointerTool.Select);
    },
    [select],
  );
  const connector = useFlowConnector({
    doc,
    undoOrigin,
    onCreated: afterConnect,
  });
  const { cancel } = connector;
  const chooseTool = useCallback(
    (next: FlowTool) => {
      cancel();
      setTool(next);
    },
    [cancel],
  );
  return { tool, setTool, chooseTool, connector };
}

/** 패널 · 작은 막대가 쓰는 선택 문맥 */
function useSelectionContext(
  selection: ReturnType<typeof useFlowSelection>,
  { setTool, connector }: FlowTools,
  requestDelete: () => void,
): FlowSelectionContextValue {
  const { selectedIds, clear } = selection;
  const { begin } = connector;
  const connectFrom = useCallback(
    (stepId: string) => {
      setTool(FlowPlaceTool.Connector);
      begin(stepId);
    },
    [setTool, begin],
  );
  return useMemo(
    () => ({ selectedIds, clear, connectFrom, requestDelete }),
    [selectedIds, clear, connectFrom, requestDelete],
  );
}

const toPointerTool = (tool: FlowTool): CanvasPointerTool =>
  tool === FlowPointerTool.Hand
    ? CanvasPointerTool.Hand
    : CanvasPointerTool.Select;

/** 따라온 단계를 고른다(렌더 중 "처리한 요청" 상태로 한 번만) */
function useArrivedSelection(
  arrived: FollowRequest | undefined,
  steps: ReadonlyMap<string, FlowStepView>,
  selection: ReturnType<typeof useFlowSelection>,
) {
  const [handled, setHandled] = useState<FollowRequest>();
  if (arrived && arrived !== handled && steps.has(arrived.itemId)) {
    setHandled(arrived);
    selection.select(arrived.itemId);
  }
}

/** 흐름 캔버스 상태: 문서 내용 · 도구 · 선택 · 편집 · 만들기 · 잇기 · 지우기 */
export function useFlowCanvas(input: FlowCanvasInput) {
  const { doc, undoOrigin, flowId, scope, arrived } = input;
  const content = useFlowContent(doc, flowId);
  const selection = useFlowSelection();
  useArrivedSelection(arrived, content.steps, selection);
  const editing = useFlowEditing(doc, undoOrigin);
  const tools = useFlowTool(doc, undoOrigin, selection.select);
  const interactions = useFlowInteractions({
    doc,
    undoOrigin,
    flowId,
    scope,
    tools,
    selection,
    edges: content.canvas.edges,
    startEditing: editing.startEditing,
    continueTyping: editing.continueTyping,
    isLabeled: (id) => content.steps.has(id) || content.notes.has(id),
  });
  const edges = useFlowEdges(content.canvas);
  const connect = useFlowConnect(doc, undoOrigin, selection.select);
  const edgeEdit = useFlowEdgeEdit(doc, undoOrigin);
  const selectionContext = useSelectionContext(
    selection,
    tools,
    interactions.deletion.request,
  );
  const context = useFlowContext({
    doc,
    undoOrigin,
    content,
    tool: tools.tool,
    editing,
    connector: tools.connector,
  });
  return {
    context,
    selectionContext,
    canvas: content.canvas,
    tool: tools.tool,
    chooseTool: tools.chooseTool,
    ...interactions,
    selectedNodeCount: [...selection.selectedIds].filter(
      (id) => content.steps.has(id) || content.notes.has(id),
    ).length,
    canvasProps: {
      selectNodes: content.selectNodes,
      edges,
      ...connect,
      ...edgeEdit,
      selectedIds: selection.selectedIds,
      onSelectedIdsChange: selection.setSelectedIds,
      pointerTool: toPointerTool(tools.tool),
      onPaneClick: interactions.onPaneClick,
      isTyping: editing.isTyping,
    },
  };
}

interface FlowContextInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  content: FlowContent;
  tool: FlowTool;
  editing: ReturnType<typeof useFlowEditing>;
  connector: ReturnType<typeof useFlowConnector>;
}

/** 노드가 읽는 편집기 문맥 */
function useFlowContext({
  doc,
  undoOrigin,
  content,
  tool,
  editing,
  connector,
}: FlowContextInput): FlowEditorContextValue {
  const { steps, notes, canvas } = content;
  const { editing: current, startEditing, finishEditing } = editing;
  const { start, pick } = connector;
  return useMemo(
    () => ({
      doc,
      undoOrigin,
      steps,
      notes,
      edges: canvas.edges,
      tool,
      editing: current,
      startEditing,
      finishEditing,
      connectorStart: start,
      pickConnector: pick,
    }),
    [
      doc,
      undoOrigin,
      steps,
      notes,
      canvas.edges,
      tool,
      current,
      startEditing,
      finishEditing,
      start,
      pick,
    ],
  );
}

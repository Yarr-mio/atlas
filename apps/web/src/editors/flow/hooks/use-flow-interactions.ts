import type { FlowEdgeView } from '@polaris/doc-model';
import { type RefObject, useCallback, useRef } from 'react';
import type * as Y from 'yjs';
import type { CanvasPoint, CanvasView } from '@/editors/canvas';
import type { FlowEditing } from '@/editors/flow/hooks/flow-editor-context';
import { FlowPlaceTool, FlowPointerTool } from '@/editors/flow/lib/flow-tools';
import type { FlowTools } from '@/editors/flow/hooks/use-flow-canvas';
import { useFlowDelete } from '@/editors/flow/hooks/use-flow-delete';
import { useFlowDrop } from '@/editors/flow/hooks/use-flow-drop';
import { useFlowPlacement } from '@/editors/flow/hooks/use-flow-placement';
import type { useFlowSelection } from '@/editors/flow/hooks/use-flow-selection';
import { useFlowShortcuts } from '@/editors/flow/hooks/use-flow-shortcuts';
import { usePointerAt } from '@/editors/flow/hooks/use-pointer-at';
import type { UndoOrigin } from '@/shared/undo';

/**
 * 빈 곳 누르기: 연결선 도구면 출발 고르기를 풀고, 아니면 고른 도구로 만든다.
 * React Flow는 빈 곳 누르기를 알린 뒤 앞 선택을 푸므로, 만들기는 그 해제 뒤로 미뤄야 새 항목이 골라진다(FL-4b)
 */
function usePaneClick(
  { tool, connector }: FlowTools,
  placeAt: (at: CanvasPoint) => boolean,
) {
  const { cancel } = connector;
  return useCallback(
    (at: CanvasPoint) => {
      if (tool === FlowPlaceTool.Connector) {
        cancel();
      } else {
        queueMicrotask(() => placeAt(at));
      }
    },
    [tool, cancel, placeAt],
  );
}

export interface FlowInteractionsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  flowId: string;
  scope: RefObject<HTMLDivElement | null>;
  tools: FlowTools;
  selection: ReturnType<typeof useFlowSelection>;
  edges: readonly FlowEdgeView[];
  startEditing: (editing: FlowEditing) => void;
  continueTyping: (char: string) => boolean;
  isLabeled: (id: string) => boolean;
}

/** 사용자 동작 → 문서 쓰기: 캔버스 누르기 · 끌어 놓기 · 단축키 · 선택 삭제 */
export function useFlowInteractions({
  doc,
  undoOrigin,
  flowId,
  scope,
  tools,
  selection,
  edges,
  startEditing,
  continueTyping,
  isLabeled,
}: FlowInteractionsInput) {
  const viewRef = useRef<CanvasView>(null);
  const { tool } = tools;
  const placement = useFlowPlacement({
    doc,
    undoOrigin,
    flowId,
    tool,
    setTool: tools.setTool,
    select: selection.select,
    startEditing,
    viewRef,
  });
  const deletion = useFlowDelete({
    doc,
    undoOrigin,
    selectedIds: selection.selectedIds,
    edges,
    onDeleted: selection.clear,
  });
  const pointer = usePointerAt();
  useFlowShortcuts({
    scope,
    viewRef,
    pointerAt: pointer.at,
    tool,
    selectedIds: selection.selectedIds,
    isLabeled,
    reset: () => {
      selection.clear();
      tools.chooseTool(FlowPointerTool.Select);
    },
    requestDelete: deletion.request,
    startEditing,
    placeAtCenter: placement.placeAtCenter,
    typeText: placement.typeText,
    continueTyping,
  });
  const onPaneClick = usePaneClick(tools, placement.placeAt);
  const drop = useFlowDrop(viewRef, placement.placeStep);
  return {
    viewRef,
    deletion,
    onPaneClick,
    wrapperProps: { ...pointer.handlers, ...drop },
  };
}

import { addFlowNote, addFlowStep } from '@polaris/doc-model';
import { FlowItemType, type FlowStepType } from '@polaris/schema';
import { type RefObject, useCallback } from 'react';
import type * as Y from 'yjs';
import type { CanvasPoint, CanvasView } from '@/editors/canvas';
import type { FlowEditing } from '@/editors/flow/hooks/flow-editor-context';
import {
  FlowPlaceTool,
  FlowPointerTool,
  type FlowTool,
  isStepTool,
} from '@/editors/flow/lib/flow-tools';
import type { UndoOrigin } from '@/shared/undo';

const NOTE_TYPE = {
  [FlowPlaceTool.Text]: FlowItemType.enum.flow_text,
  [FlowPlaceTool.Memo]: FlowItemType.enum.flow_memo,
} as const;

const HALF = 2;

/** 막 만든 텍스트 · 메모의 그 자리 편집. initial은 바로 타자로 친 글(빈 글이면 한글 조합 시작) */
const editingOf = (
  id: string | null,
  initial?: string,
): FlowEditing | undefined =>
  id ? { id, ...(initial === undefined ? {} : { initial }) } : undefined;

/** 만든 항목을 고르고(텍스트 · 메모는 바로 글 쓰기) 선택 도구로 돌아간다 */
function usePlaced({
  setTool,
  select,
  startEditing,
}: Pick<FlowPlacementInput, 'setTool' | 'select' | 'startEditing'>) {
  return useCallback(
    (id: string | null, editing?: FlowEditing) => {
      setTool(FlowPointerTool.Select);
      if (!id) {
        return;
      }
      select(id);
      if (editing) {
        startEditing(editing);
      }
    },
    [setTool, select, startEditing],
  );
}

export interface FlowPlacementInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  flowId: string;
  tool: FlowTool;
  setTool: (tool: FlowTool) => void;
  select: (id: string) => void;
  startEditing: (editing: FlowEditing) => void;
  viewRef: RefObject<CanvasView | null>;
}

/**
 * 만들기(FL-4 · FL-5): 도구로 캔버스를 누르면 그 자리, 끌어 놓으면 놓은 자리, Enter면 화면 가운데.
 * 만든 항목을 고르고 선택 도구로 돌아간다. 텍스트 · 메모는 바로 글을 쓴다
 */
export function useFlowPlacement({
  doc,
  undoOrigin,
  flowId,
  tool,
  setTool,
  select,
  startEditing,
  viewRef,
}: FlowPlacementInput) {
  const placed = usePlaced({ setTool, select, startEditing });

  const placeStep = useCallback(
    (stepType: FlowStepType, at: CanvasPoint) =>
      placed(addFlowStep(doc, { flowId, stepType, at }, undoOrigin)),
    [doc, flowId, undoOrigin, placed],
  );

  const placeNote = useCallback(
    (
      type: (typeof NOTE_TYPE)[keyof typeof NOTE_TYPE],
      at: CanvasPoint,
      initial?: string,
    ) => {
      const id = addFlowNote(doc, { flowId, type, at }, undoOrigin);
      placed(id, editingOf(id, initial));
    },
    [doc, flowId, undoOrigin, placed],
  );

  /** 고른 도구로 그 자리에 만든다. 만들 도구가 아니면 false */
  const placeAt = useCallback(
    (at: CanvasPoint): boolean => {
      if (isStepTool(tool)) {
        placeStep(tool, at);
        return true;
      }
      if (tool === FlowPlaceTool.Text || tool === FlowPlaceTool.Memo) {
        placeNote(NOTE_TYPE[tool], at);
        return true;
      }
      return false;
    },
    [tool, placeStep, placeNote],
  );

  /** 단계 도구를 고른 채 Enter: 보이는 화면 가운데 */
  const placeAtCenter = useCallback((): boolean => {
    const box = viewRef.current?.visibleBox();
    if (!box || !isStepTool(tool)) {
      return false;
    }
    placeStep(tool, {
      x: box.x + box.width / HALF,
      y: box.y + box.height / HALF,
    });
    return true;
  }, [tool, placeStep, viewRef]);

  /** 빈 캔버스에서 바로 타자(FL-5): 포인터 자리에 텍스트, 친 글자로 시작 */
  const typeText = useCallback(
    (at: CanvasPoint, initial: string) =>
      placeNote(FlowItemType.enum.flow_text, at, initial),
    [placeNote],
  );

  return { placeAt, placeAtCenter, placeStep, typeText };
}

import type { RefObject } from 'react';
import type { CanvasPoint, CanvasView } from '@/editors/canvas';
import type { FlowEditing } from '@/editors/flow/hooks/flow-editor-context';
import { FlowPointerTool, type FlowTool } from '@/editors/flow/lib/flow-tools';
import { useFlowKeys } from '@/editors/flow/hooks/use-flow-keys';

export interface FlowShortcutsInput {
  scope: RefObject<Element | null>;
  viewRef: RefObject<CanvasView | null>;
  /** 캔버스 위 포인터 자리(화면 좌표). 밖이면 null */
  pointerAt: RefObject<CanvasPoint | null>;
  tool: FlowTool;
  selectedIds: ReadonlySet<string>;
  /** 이름 · 글을 고칠 수 있는 항목(단계 · 텍스트 · 메모)인지 */
  isLabeled: (id: string) => boolean;
  reset: () => void;
  requestDelete: () => void;
  startEditing: (editing: FlowEditing) => void;
  placeAtCenter: () => boolean;
  typeText: (at: CanvasPoint, char: string) => void;
  /** 막 연 바로 타자 입력칸에 글자를 잇는다. 연 칸이 없으면 false */
  continueTyping: (char: string) => boolean;
}

/** 흐름 캔버스 단축키: Esc(FL-15) · Delete(FL-11) · F2(FL-6) · Enter(FL-4) · 바로 타자(FL-5, 한글 조합 시작 포함) */
export function useFlowShortcuts(input: FlowShortcutsInput): void {
  const { selectedIds, viewRef, pointerAt, tool } = input;
  useFlowKeys(input.scope, {
    escape: input.reset,
    remove: () => {
      input.requestDelete();
      return selectedIds.size > 0;
    },
    rename: () => {
      const [only] = selectedIds;
      if (
        selectedIds.size !== 1 ||
        only === undefined ||
        !input.isLabeled(only)
      ) {
        return false;
      }
      input.startEditing({ id: only });
      return true;
    },
    enter: input.placeAtCenter,
    type: (char) => {
      if (input.continueTyping(char)) {
        return true;
      }
      const at = pointerAt.current;
      const view = viewRef.current;
      if (!at || !view || tool === FlowPointerTool.Hand) {
        return false;
      }
      input.typeText(view.toCanvasPoint(at), char);
      return true;
    },
  });
}

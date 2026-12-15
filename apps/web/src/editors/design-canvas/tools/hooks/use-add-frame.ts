import { addScreenNode, type ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { type RefObject, useCallback } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import type { FramePreset } from '@/editors/design-canvas/tools/lib/design-tools';
import { freeFrameSpot } from '@/editors/design-canvas/tools/lib/placement';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

export interface AddFrameInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodes: readonly ScreenNodeView[];
  viewRef: RefObject<CanvasView | null>;
  created: (id: string) => void;
}

/** 프레임 크기 목록에서 고른 프레임(CV-2): 빈 자리 최상위(레이어 맨 위)에 두고, 고르고, 보여 준다 */
export function useAddFrame({
  doc,
  undoOrigin,
  nodes,
  viewRef,
  created,
}: AddFrameInput) {
  return useCallback(
    (preset: FramePreset) => {
      const rect = {
        ...freeFrameSpot(nodes),
        width: preset.width,
        height: preset.height,
      };
      const id = asUndoStep(undoOrigin, () =>
        addScreenNode(
          doc,
          { type: ScreenNodeType.enum.frame, parent: null, rect },
          undoOrigin,
        ),
      );
      if (id !== null) {
        created(id);
        viewRef.current?.reveal(rect);
      }
    },
    [doc, undoOrigin, nodes, viewRef, created],
  );
}

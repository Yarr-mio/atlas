import { addScreenNode, type ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { type FramePreset, freeFrameSpot } from '@/editors/design-canvas';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 화면 추가 창에 적은 것(SB-7) */
export interface NewScreen {
  readonly name: string;
  readonly preset: FramePreset;
  readonly screenId: string;
  readonly screenPath: string;
}

/**
 * 화면 추가(SB-7): 디자인 캔버스 빈 자리에 그 크기의 최상위 프레임을 만든다(카드가 생긴다).
 * 화면은 옮기지 않는다. ⌘Z 한 번에 사라진다
 */
export function useAddScreen(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  nodes: readonly ScreenNodeView[],
) {
  return useCallback(
    ({ name, preset, screenId, screenPath }: NewScreen) =>
      asUndoStep(undoOrigin, () =>
        addScreenNode(
          doc,
          {
            type: ScreenNodeType.enum.frame,
            parent: null,
            rect: {
              ...freeFrameSpot(nodes),
              width: preset.width,
              height: preset.height,
            },
            name,
            screenId,
            screenPath,
          },
          undoOrigin,
        ),
      ),
    [doc, undoOrigin, nodes],
  );
}

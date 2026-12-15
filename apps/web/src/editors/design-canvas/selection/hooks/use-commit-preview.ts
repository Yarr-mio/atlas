import {
  setScreenNodeParent,
  setScreenNodeRect,
  updateScreenNode,
} from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import {
  type Preview,
  rounded,
} from '@/editors/design-canvas/selection/lib/preview';
import type { Reparent } from '@/editors/design-canvas/selection/lib/reparent';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/**
 * 끄는 중 바뀐 칸을 문서에 쓴다: 한 번 끌기 = 한 트랜잭션 = ⌘Z 한 번. 자리를 쓴 뒤 부모를 바꾼다
 * (부모 바꾸기는 캔버스 위 자리를 지킨다)
 */
export function useCommitPreview(doc: Y.Doc, undoOrigin: UndoOrigin) {
  return useCallback(
    (preview: Preview, reparents: readonly Reparent[] = []) => {
      if (preview.size === 0) {
        return;
      }
      asUndoStep(undoOrigin, () =>
        doc.transact(() => {
          for (const [id, { points, ...rect }] of preview) {
            setScreenNodeRect(doc, id, rounded(rect));
            if (points) {
              updateScreenNode(doc, id, { points });
            }
          }
          for (const { id, parent } of reparents) {
            setScreenNodeParent(doc, id, parent);
          }
        }, undoOrigin),
      );
    },
    [doc, undoOrigin],
  );
}

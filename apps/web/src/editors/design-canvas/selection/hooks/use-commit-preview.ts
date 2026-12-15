import {
  setScreenNodeParent,
  setScreenNodeRect,
  updateScreenNode,
} from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import type {
  NodePatch,
  Preview,
} from '@/editors/design-canvas/selection/lib/preview';
import type { Reparent } from '@/editors/design-canvas/selection/lib/reparent';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 쓰는 자리 · 크기 정밀도(소수 둘째 자리, 선 점과 같음). 가이드에 붙은 값이 더하기 오차 없이 정확히 남는다 */
const PRECISION = 100;

function rounded(rect: Omit<NodePatch, 'points'>): Omit<NodePatch, 'points'> {
  return Object.fromEntries(
    Object.entries(rect).map(([key, value]) => [
      key,
      Math.round(value * PRECISION) / PRECISION,
    ]),
  );
}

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

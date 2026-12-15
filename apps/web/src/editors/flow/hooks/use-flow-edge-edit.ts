import {
  setFlowEdgeBend,
  setFlowEdgeEnds,
  setFlowLabel,
} from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import type { CanvasConnection, CanvasEdgePatch } from '@/editors/canvas';
import type { UndoOrigin } from '@/shared/undo';

/** 캔버스에서 선 고치기(FL-9): 끝점을 다른 단계로 끌기 · 가운데 꺾임 끌기 */
export function useFlowEdgeEdit(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const onReconnect = useCallback(
    (edgeId: string, { source, target }: CanvasConnection) => {
      setFlowEdgeEnds(doc, edgeId, { from: source, to: target }, undoOrigin);
    },
    [doc, undoOrigin],
  );
  const onEdgeChange = useCallback(
    (edgeId: string, { bend, label }: CanvasEdgePatch) => {
      if (bend) {
        setFlowEdgeBend(doc, edgeId, bend, undoOrigin);
      }
      if (label !== undefined) {
        setFlowLabel(doc, edgeId, label, undoOrigin);
      }
    },
    [doc, undoOrigin],
  );
  return { onReconnect, onEdgeChange };
}

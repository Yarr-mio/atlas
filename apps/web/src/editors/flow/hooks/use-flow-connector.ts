import { addFlowEdge } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo';

export interface FlowConnectorInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  onCreated: (edgeId: string) => void;
}

/** 연결선 도구(FL-7): 출발 단계 → 도착 단계를 차례로 누르면 연결선이 생긴다 */
export function useFlowConnector({
  doc,
  undoOrigin,
  onCreated,
}: FlowConnectorInput) {
  const [start, setStart] = useState<string | null>(null);
  const cancel = useCallback(() => setStart(null), []);
  const pick = useCallback(
    (stepId: string) => {
      if (start === null || start === stepId) {
        setStart(stepId);
        return;
      }
      const id = addFlowEdge(doc, start, stepId, undoOrigin);
      setStart(null);
      if (id) {
        onCreated(id);
      }
    },
    [doc, undoOrigin, onCreated, start],
  );
  return { start, pick, begin: setStart, cancel };
}

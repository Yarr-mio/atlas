import { addFlow, type FlowView, selectFlows } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

/** 고른 흐름(FL-1). 고른 흐름이 지워지면 첫 흐름으로 돌아간다 */
export function useFlowChoice(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const flows: FlowView[] = useDocSelector(doc, selectFlows);
  const [chosen, setChosen] = useState<string | null>(null);
  const current = flows.find((flow) => flow.id === chosen) ?? flows[0] ?? null;
  const addNew = useCallback(() => {
    setChosen(addFlow(doc, undoOrigin));
  }, [doc, undoOrigin]);
  return { flows, current, choose: setChosen, addNew };
}

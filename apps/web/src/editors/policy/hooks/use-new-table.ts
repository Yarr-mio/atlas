import { addPolicyTable, DEFAULT_POLICY_COLUMNS } from '@polaris/doc-model';
import { useCallback, useRef, useState } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import { estimateTableSize } from '@/editors/policy/lib/table-placement';
import { useTablePlacement } from '@/editors/policy/hooks/use-table-placement';
import type { UndoOrigin } from '@/shared/undo';

/** `＋ 표 추가`로 만든 표: 기본 열 · 빈 행 하나 */
const NEW_TABLE_ROWS = 1;
const NEW_TABLE_SIZE = estimateTableSize(
  DEFAULT_POLICY_COLUMNS.length,
  NEW_TABLE_ROWS,
);

/** `＋ 표 추가`(POL-2): 이름 창을 열고, 이름을 받으면 보이는 빈 자리에 표를 만들어 화면을 옮긴다 */
export function useNewTable(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const [naming, setNaming] = useState(false);
  const openNaming = useCallback(() => setNaming(true), []);
  const closeNaming = useCallback(() => setNaming(false), []);
  const viewRef = useRef<CanvasView>(null);
  const placement = useTablePlacement(viewRef);

  const createTable = (title: string) => {
    const at = placement.spotFor(NEW_TABLE_SIZE);
    addPolicyTable(doc, { title, at }, undoOrigin);
    placement.reveal({ ...at, ...NEW_TABLE_SIZE });
    setNaming(false);
  };

  return { naming, openNaming, closeNaming, createTable, viewRef, placement };
}

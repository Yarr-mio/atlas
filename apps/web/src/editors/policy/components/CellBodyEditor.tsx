import { ensurePolicyCellBody, policyCellBody } from '@polaris/doc-model';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type * as Y from 'yjs';
import { BlockEditor } from '@/editors/blocks';
import {
  CELL_MENU_ITEMS,
  createCellSetup,
} from '@/editors/policy/lib/cell-block-setup';
import { onFocusLeave } from '@/editors/policy/lib/focus-leave';
import { usePolicyEditor } from '@/editors/policy/hooks/policy-editor-context';
import type { CellRef } from '@/editors/policy/lib/table-selection';
import { useDocSelector } from '@/shared/collab';

export interface CellBodyEditorProps {
  cell: CellRef;
  label: string;
  onDone: () => void;
}

/**
 * 셀 바로 편집(POL-21): 공통 블록 편집기(손잡이 없음, 이미지 · 표 없는 메뉴). Enter는 새 블록,
 * Esc · 다른 곳 누르기로 끝낸다. 아직 블록이 아닌 셀(빈 셀 · 예전 셀)은 열 때 블록으로 바꾼다
 */
export function CellBodyEditor({ cell, label, onDone }: CellBodyEditorProps) {
  const { doc } = usePolicyEditor();
  const { rowId, columnId } = cell;
  const select = useCallback(
    (current: Y.Doc) => policyCellBody(current, { rowId, columnId }),
    [rowId, columnId],
  );
  const body = useDocSelector(doc, select);
  const onDoneRef = useRef(onDone);
  useLayoutEffect(() => {
    onDoneRef.current = onDone;
  });
  const createSetup = useCallback(
    () => createCellSetup(() => onDoneRef.current()),
    [],
  );

  useEffect(() => {
    if (!body) {
      ensurePolicyCellBody(doc, { rowId, columnId });
    }
  }, [body, doc, rowId, columnId]);

  return (
    <div className="nodrag nopan nowheel nokey" onBlur={onFocusLeave(onDone)}>
      {body && (
        <BlockEditor
          body={body}
          label={label}
          createSetup={createSetup}
          menuItems={CELL_MENU_ITEMS}
          handle={false}
          autoFocus
          className="policy-cell"
        />
      )}
    </div>
  );
}

import { deleteFlowItems, selectItem, setFlowLabel } from '@polaris/doc-model';
import { FlowItemType } from '@polaris/schema';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import type { FlowEditing } from '@/editors/flow/flow-editor-context';
import type { UndoOrigin } from '@/shared/undo';

const TYPE_FIELD = 'type';
const TEXT_FIELD = 'text';

/** 글이 빈 캔버스 텍스트인지 */
function isEmptyText(doc: Y.Doc, id: string): boolean {
  const fields = selectItem(doc, id)?.fields;
  const text = fields?.[TEXT_FIELD];
  return (
    fields?.[TYPE_FIELD] === FlowItemType.enum.flow_text &&
    (typeof text !== 'string' || text.trim() === '')
  );
}

/**
 * 그 자리 이름 · 글 편집(FL-5 · FL-6). 마치면(value) 저장하고, 취소(null)면 그대로 둔다.
 * 글이 빈 텍스트는 캔버스에 남기지 않는다(R-6)
 */
export function useFlowEditing(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const [editing, setEditing] = useState<FlowEditing | null>(null);
  const finishEditing = useCallback(
    (value: string | null) => {
      if (!editing) {
        return;
      }
      setEditing(null);
      if (value !== null) {
        setFlowLabel(doc, editing.id, value, undoOrigin);
      }
      if (isEmptyText(doc, editing.id)) {
        deleteFlowItems(doc, [editing.id], undoOrigin);
      }
    },
    [doc, undoOrigin, editing],
  );
  return { editing, startEditing: setEditing, finishEditing };
}

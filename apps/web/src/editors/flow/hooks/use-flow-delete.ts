import { deleteFlowItems } from '@polaris/doc-model';
import { useCallback, useState } from 'react';
import type * as Y from 'yjs';
import {
  shouldConfirmDelete,
  stopConfirmingDelete,
} from '@/editors/flow/lib/delete-confirm-preference';
import type { UndoOrigin } from '@/shared/undo';

export interface FlowDeleteInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  selectedIds: ReadonlySet<string>;
  onDeleted: () => void;
}

/** 선택 삭제(FL-11): 확인 창 뒤 지운다. `다시는 묻지 않기`를 고르면 다음부터 바로 지운다 */
export function useFlowDelete({
  doc,
  undoOrigin,
  selectedIds,
  onDeleted,
}: FlowDeleteInput) {
  const [asking, setAsking] = useState(false);
  const remove = useCallback(() => {
    deleteFlowItems(doc, [...selectedIds], undoOrigin);
    onDeleted();
  }, [doc, undoOrigin, selectedIds, onDeleted]);
  const request = useCallback(() => {
    if (selectedIds.size === 0) {
      return;
    }
    if (shouldConfirmDelete()) {
      setAsking(true);
    } else {
      remove();
    }
  }, [selectedIds, remove]);
  const confirm = useCallback(
    (skipNextTime: boolean) => {
      if (skipNextTime) {
        stopConfirmingDelete();
      }
      setAsking(false);
      remove();
    },
    [remove],
  );
  const cancel = useCallback(() => setAsking(false), []);
  return { asking, request, confirm, cancel };
}

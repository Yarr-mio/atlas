import { useCallback, useState } from 'react';
import type { ErdModel } from '@/editors/erd/lib/erd-model';

/** 고른 테이블 · 관계선. `[[ERD#이름]]`으로 열면 그 테이블(컬럼이면 그 컬럼의 테이블)을 골라 둔다 */
export function useErdSelection(model: ErdModel, focusItemId: string | null) {
  const focusTableId =
    focusItemId === null
      ? null
      : (model.tableOf.get(focusItemId) ?? focusItemId);
  const [selectedId, setSelectedId] = useState(focusTableId);
  const [shownFocus, setShownFocus] = useState(focusItemId);
  if (shownFocus !== focusItemId) {
    setShownFocus(focusItemId);
    setSelectedId(focusTableId);
  }
  const clear = useCallback(() => setSelectedId(null), []);
  return { selectedId, setSelectedId, clear, focusTableId };
}

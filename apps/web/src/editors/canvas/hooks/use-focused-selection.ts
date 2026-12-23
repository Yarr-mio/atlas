import { useCallback, useState } from 'react';

/**
 * 고른 노드 · 선. `[[문서#이름]]`으로 열면 그 노드(focusId)를 골라 두고, 다른 이름으로 열면 다시 고른다.
 * 연 항목이 노드 안의 것(예: ERD 컬럼)이면 openedId로 따로 넘긴다
 */
export function useFocusedSelection(
  focusId: string | null,
  openedId: string | null = focusId,
) {
  const [selectedId, setSelectedId] = useState(focusId);
  const [shownFocus, setShownFocus] = useState(openedId);
  if (shownFocus !== openedId) {
    setShownFocus(openedId);
    setSelectedId(focusId);
  }
  const clear = useCallback(() => setSelectedId(null), []);
  return { selectedId, setSelectedId, clear };
}

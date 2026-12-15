import type { ScreenNodeView } from '@polaris/doc-model';
import { useCallback, useMemo, useState } from 'react';

const NO_SELECTION: ReadonlySet<string> = new Set();

/**
 * 레이어 열 · 캔버스가 함께 쓰는 선택. 지워진 노드는 뺀다. 하나만 골랐을 때의 id(Enter로 텍스트 고치기)와
 * 새로 만든 요소 하나만 고르기(도구)를 함께 준다
 */
export function useDesignSelection(byId: ReadonlyMap<string, ScreenNodeView>) {
  const [selected, setSelected] = useState(NO_SELECTION);
  const selectedIds = useMemo(
    () => new Set([...selected].filter((id) => byId.has(id))),
    [selected, byId],
  );
  const [only] = selectedIds;
  const selectOne = useCallback(
    (id: string | null) =>
      setSelected(id === null ? NO_SELECTION : new Set([id])),
    [],
  );
  return {
    selectedIds,
    setSelected,
    selectOne,
    onlyId: selectedIds.size === 1 && only !== undefined ? only : null,
  };
}

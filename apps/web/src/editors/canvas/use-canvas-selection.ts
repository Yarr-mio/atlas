import type { SelectionChange } from '@xyflow/react';
import { useCallback, useState } from 'react';

function nextSelection(
  current: string | null,
  changes: readonly SelectionChange[],
): string | null {
  return changes.reduce<string | null>((id, change) => {
    if (change.selected) {
      return change.id;
    }
    return id === change.id ? null : id;
  }, current);
}

/** 노드 · 선 중 하나만 고른다. 빈 곳을 누르면 해제된다 */
export function useCanvasSelection() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const onSelectionChanges = useCallback(
    (changes: readonly SelectionChange[]) => {
      if (changes.length > 0) {
        setSelectedId((current) => nextSelection(current, changes));
      }
    },
    [],
  );
  return { selectedId, onSelectionChanges };
}

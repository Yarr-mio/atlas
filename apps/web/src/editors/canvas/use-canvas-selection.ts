import type { SelectionChange } from '@xyflow/react';
import { useCallback, useEffect, useRef, useState } from 'react';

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

/** 편집기가 선택을 쥐면(예: 고른 관계선의 오른쪽 패널) 넘긴다 */
export interface ControlledSelection {
  readonly selectedId: string | null;
  readonly onSelect: (id: string | null) => void;
}

/** 노드 · 선 중 하나만 고른다. 빈 곳을 누르면 해제된다 */
export function useCanvasSelection(controlled?: ControlledSelection) {
  const [own, setOwn] = useState<string | null>(null);
  const selectedId = controlled ? controlled.selectedId : own;
  const onSelect = controlled?.onSelect;
  const select = useCallback(
    (id: string | null) => (onSelect ? onSelect(id) : setOwn(id)),
    [onSelect],
  );
  // 노드 · 선 변경이 한 번 누름에 따로 오므로 아직 그리기 전인 마지막 선택을 기준으로 잇는다
  const latest = useRef(selectedId);
  useEffect(() => {
    latest.current = selectedId;
  }, [selectedId]);
  const onSelectionChanges = useCallback(
    (changes: readonly SelectionChange[]) => {
      const next = nextSelection(latest.current, changes);
      if (changes.length > 0 && next !== latest.current) {
        latest.current = next;
        select(next);
      }
    },
    [select],
  );
  return { selectedId, select, onSelectionChanges };
}

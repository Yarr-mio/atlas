import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { LatestState } from '@/features/qa/hooks/use-qa-tc-grid-events';
import type {
  QaTcPoint,
  QaTcRange,
} from '@/features/qa/lib/qa-tc-selection-range';

type StateInput = Pick<LatestState, 'sheet' | 'content' | 'readOnly'>;

/** 연속 키 입력에서도 최신 선택과 입력 상태를 읽는 상태 */
export function useQaTcGridState(input: StateInput) {
  const { sheet, content, readOnly } = input;
  const [range, setRange] = useState<QaTcRange | null>(null);
  const [editing, setEditing] = useState<QaTcPoint | null>(null);
  const latest = useRef<LatestState>({
    sheet,
    content,
    range,
    editing,
    readOnly,
  });
  useLayoutEffect(() => {
    latest.current = { ...latest.current, sheet, content, readOnly };
  });
  const updateRange = useCallback(
    (update: (previous: QaTcRange | null) => QaTcRange | null) => {
      latest.current.range = update(latest.current.range);
      setRange(latest.current.range);
    },
    [],
  );
  const updateEditing = useCallback((point: QaTcPoint | null) => {
    latest.current.editing = point;
    setEditing(point);
  }, []);
  return { range, editing, latest, updateRange, updateEditing };
}

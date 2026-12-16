import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type CellRef,
  SelectionKind,
  type TableSelection,
} from '@/editors/policy/lib/table-selection';

type LineKind = typeof SelectionKind.Rows | typeof SelectionKind.Columns;

/**
 * 표 카드 안 선택 상태. 누르면 시작하고, 누른 채 다른 셀 · 행 번호 · 열 제목에 들어가면 넓힌다.
 * Shift를 누르고 누르면 기존 시작점에서 넓힌다. 떼거나 포인터가 취소(pointercancel)되면 넓히기를 멈춘다
 */
export function useTableSelection() {
  const [selection, setSelection] = useState<TableSelection | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    const stop = () => {
      dragging.current = false;
    };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, []);

  const pressCell = useCallback((cell: CellRef, extend: boolean) => {
    dragging.current = true;
    setSelection((current) =>
      extend && current?.kind === SelectionKind.Cells
        ? { ...current, focus: cell }
        : { kind: SelectionKind.Cells, anchor: cell, focus: cell },
    );
  }, []);

  const enterCell = useCallback((cell: CellRef) => {
    if (!dragging.current) {
      return;
    }
    setSelection((current) =>
      current?.kind === SelectionKind.Cells
        ? { ...current, focus: cell }
        : current,
    );
  }, []);

  const pressLine = useCallback(
    (kind: LineKind, id: string, extend: boolean) => {
      dragging.current = true;
      setSelection((current) =>
        extend && current?.kind === kind
          ? { ...current, focus: id }
          : { kind, anchor: id, focus: id },
      );
    },
    [],
  );

  const enterLine = useCallback((kind: LineKind, id: string) => {
    if (!dragging.current) {
      return;
    }
    setSelection((current) =>
      current?.kind === kind ? { ...current, focus: id } : current,
    );
  }, []);

  const clear = useCallback(() => setSelection(null), []);

  return { selection, pressCell, enterCell, pressLine, enterLine, clear };
}

export type TableSelectionControls = ReturnType<typeof useTableSelection>;

import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';

const DRAG_THRESHOLD = 4;
const HALF = 2;
const ROW_SELECTOR = 'tr[data-tc-row-id]';
const POINTER_CANCEL = 'pointercancel';

interface DragState {
  rowId: string;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
  targetId: string | null;
  after: boolean;
}

function rowAt(x: number, y: number): HTMLElement | null {
  const row = document.elementFromPoint(x, y)?.closest(ROW_SELECTOR);
  return row instanceof HTMLElement ? row : null;
}

function targetAfter(
  ids: readonly string[],
  dragged: string,
  targetId: string,
  after: boolean,
): string | null | undefined {
  const remaining = ids.filter((id) => id !== dragged);
  const index = remaining.indexOf(targetId);
  if (index < 0 || targetId === dragged) {
    return undefined;
  }
  if (after) {
    return targetId;
  }
  return index === 0 ? null : (remaining[index - 1] ?? null);
}

function trackMove(
  current: DragState,
  event: globalThis.PointerEvent,
  onMoved: () => void,
) {
  const distance = Math.hypot(
    event.clientX - current.startX,
    event.clientY - current.startY,
  );
  if (!current.moved && distance < DRAG_THRESHOLD) {
    return;
  }
  current.moved = true;
  onMoved();
  const row = rowAt(event.clientX, event.clientY);
  current.targetId = null;
  if (row) {
    const box = row.getBoundingClientRect();
    current.targetId = row.dataset.tcRowId ?? null;
    current.after = event.clientY > box.top + box.height / HALF;
  }
  event.preventDefault();
}

function suppressNextClick() {
  const stopClick = (click: MouseEvent) => {
    click.preventDefault();
    click.stopPropagation();
  };
  window.addEventListener('click', stopClick, { capture: true, once: true });
  window.setTimeout(() => {
    window.removeEventListener('click', stopClick, true);
  }, 0);
}

function finishDrag(
  current: DragState,
  event: globalThis.PointerEvent,
  latest: {
    rowIds: readonly string[];
    move: (rowId: string, afterRowId: string | null) => void;
  },
) {
  if (current.moved) {
    suppressNextClick();
  }
  if (!current.moved || !current.targetId || event.type === POINTER_CANCEL) {
    return;
  }
  const after = targetAfter(
    latest.rowIds,
    current.rowId,
    current.targetId,
    current.after,
  );
  if (after !== undefined) {
    latest.move(current.rowId, after);
  }
}

/** 손잡이 포인터 드래그로 행 이동 */
export function useQaTcRowDrag(
  rowIds: readonly string[],
  move: (rowId: string, afterRowId: string | null) => void,
) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const state = useRef<DragState | null>(null);
  const latest = useRef({ rowIds, move });

  useEffect(() => {
    latest.current = { rowIds, move };
  });

  useEffect(() => {
    const onMove = (event: globalThis.PointerEvent) => {
      const current = state.current;
      if (current && event.pointerId === current.pointerId) {
        trackMove(current, event, () => setDraggingId(current.rowId));
      }
    };
    const finish = (event: globalThis.PointerEvent) => {
      const current = state.current;
      if (!current || event.pointerId !== current.pointerId) {
        return;
      }
      state.current = null;
      setDraggingId(null);
      finishDrag(current, event, latest.current);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, []);

  const start = (rowId: string, event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) {
      return;
    }
    state.current = {
      rowId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      targetId: null,
      after: false,
    };
  };

  return { draggingId, start };
}

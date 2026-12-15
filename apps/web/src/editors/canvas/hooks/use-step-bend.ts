import { useCallback, useRef, useState } from 'react';
import { useCanvasEdgeActions } from '@/editors/canvas/hooks/canvas-edge-context';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';
import { dragBend, NO_BEND } from '@/editors/canvas/lib/edge-geometry';
import { useFlowDrag } from '@/editors/canvas/hooks/use-flow-drag';

/**
 * 직각 선 가운데 꺾임 끌기(FL-9): 끄는 동안은 화면에만 두고, 놓으면 한 번에 저장한다(실행 취소 한 번)
 */
export function useStepBend(id: string, stored: CanvasPoint | undefined) {
  const { change } = useCanvasEdgeActions();
  const [preview, setPreview] = useState<CanvasPoint | null>(null);
  const bend = preview ?? stored ?? NO_BEND;
  const pressed = useRef<CanvasPoint>(NO_BEND);
  const latest = useRef<CanvasPoint | null>(null);
  const commit = useCallback(() => {
    if (latest.current) {
      change?.(id, { bend: latest.current });
    }
    latest.current = null;
    setPreview(null);
  }, [change, id]);
  const drag = useFlowDrag({
    start: (at) => {
      pressed.current = at;
    },
    move: (at) => {
      const next = dragBend(bend, pressed.current, at);
      latest.current = next;
      setPreview(next);
    },
    end: commit,
  });
  return { bend, drag, editable: change !== undefined };
}

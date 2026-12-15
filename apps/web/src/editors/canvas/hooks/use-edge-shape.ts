import { useCallback, useRef, useState } from 'react';
import { useCanvasEdgeActions } from '@/editors/canvas/hooks/canvas-edge-context';
import type {
  CanvasEdgeData,
  CanvasPoint,
} from '@/editors/canvas/lib/canvas-types';
import {
  dragBend,
  EDGE_MIDDLE,
  type EdgeCurve,
  nearestAt,
  NO_BEND,
} from '@/editors/canvas/lib/edge-geometry';
import { useFlowDrag } from '@/editors/canvas/hooks/use-flow-drag';

interface Preview {
  readonly bend?: CanvasPoint;
  readonly labelAt?: number;
}

/**
 * 선 모양(곡선 · 이름 위치): 끄는 동안은 화면에만 두고, 놓으면 한 번에 저장한다(실행 취소 한 번)
 */
export function useEdgeShape(
  id: string,
  data: CanvasEdgeData | undefined,
  curveOf: (bend: CanvasPoint) => EdgeCurve,
) {
  const { change } = useCanvasEdgeActions();
  const [preview, setPreview] = useState<Preview | null>(null);
  const bend = preview?.bend ?? data?.bend ?? NO_BEND;
  const labelAt = preview?.labelAt ?? data?.labelAt ?? EDGE_MIDDLE;
  const pressed = useRef<CanvasPoint>(NO_BEND);
  const latest = useRef<Preview | null>(null);
  const show = (next: Preview) => {
    latest.current = next;
    setPreview(next);
  };
  const commit = useCallback(() => {
    if (latest.current) {
      change?.(id, latest.current);
    }
    latest.current = null;
    setPreview(null);
  }, [change, id]);
  const startAt = useCallback((at: CanvasPoint) => {
    pressed.current = at;
  }, []);

  const dragHandle = useFlowDrag({
    start: startAt,
    move: (at) => show({ bend: dragBend(bend, pressed.current, at) }),
    end: commit,
  });
  const dragLabel = useFlowDrag({
    start: startAt,
    move: (at) => show({ labelAt: nearestAt(curveOf(bend), at) }),
    end: commit,
  });
  return {
    bend,
    labelAt,
    dragHandle,
    dragLabel,
    editable: change !== undefined,
  };
}

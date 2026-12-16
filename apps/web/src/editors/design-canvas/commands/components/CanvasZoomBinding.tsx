import { useReactFlow } from '@xyflow/react';
import { type RefObject, useEffect } from 'react';
import { TOP_BAR_FIT_VIEW_OPTIONS } from '@/editors/canvas';
import type { CanvasZoom } from '@/editors/design-canvas/commands/lib/command-handlers';

const ACTUAL_SIZE = 1;
const FIT_BOX_OPTIONS = { padding: TOP_BAR_FIT_VIEW_OPTIONS.padding };

/** 보기 배율 명령(CV-28)을 공통 캔버스(React Flow) 안에서 건다. 그리는 것은 없다 */
export function CanvasZoomBinding({
  zoomRef,
}: {
  zoomRef: RefObject<CanvasZoom | null>;
}) {
  const flow = useReactFlow();
  useEffect(() => {
    zoomRef.current = {
      fitAll: () => void flow.fitView(TOP_BAR_FIT_VIEW_OPTIONS),
      fitBox: (box) => void flow.fitBounds(box, FIT_BOX_OPTIONS),
      actual: () => void flow.zoomTo(ACTUAL_SIZE),
      zoomIn: () => void flow.zoomIn(),
      zoomOut: () => void flow.zoomOut(),
    };
    return () => {
      zoomRef.current = null;
    };
  }, [flow, zoomRef]);
  return null;
}

import { useViewportStore } from '@xyflow/react';
import { type RefObject, useEffect } from 'react';
import {
  CANVAS_ZOOM_VARIABLE,
  selectZoom,
} from '@/editors/canvas/lib/canvas-config';

export function useZoomVariable(target: RefObject<HTMLElement | null>): void {
  const zoom = useViewportStore(selectZoom);
  useEffect(() => {
    target.current?.style.setProperty(CANVAS_ZOOM_VARIABLE, String(zoom));
  }, [target, zoom]);
}

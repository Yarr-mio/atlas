import { type RefObject, useEffect } from 'react';
import type { Viewport } from '@/model';
import { zoomAt } from '@/engines/custom/geometry';

const WHEEL_ZOOM_SPEED = 0.01;

export function useWheelViewport(rootRef: RefObject<HTMLDivElement | null>, setViewport: (fn: (v: Viewport) => Viewport) => void) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        setViewport((v) => zoomAt(v, e.clientX, e.clientY, v.zoom * Math.exp(-e.deltaY * WHEEL_ZOOM_SPEED)));
      } else {
        setViewport((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [rootRef, setViewport]);
}

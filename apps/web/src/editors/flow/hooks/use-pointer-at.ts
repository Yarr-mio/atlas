import { type PointerEvent, useCallback, useRef } from 'react';
import type { CanvasPoint } from '@/editors/canvas';

/** 캔버스 위 마지막 포인터 자리(화면 좌표). 캔버스 밖으로 나가면 null(FL-5 바로 타자 자리) */
export function usePointerAt() {
  const at = useRef<CanvasPoint | null>(null);
  const onPointerMove = useCallback((event: PointerEvent) => {
    at.current = { x: event.clientX, y: event.clientY };
  }, []);
  const onPointerLeave = useCallback(() => {
    at.current = null;
  }, []);
  return { at, handlers: { onPointerMove, onPointerLeave } };
}

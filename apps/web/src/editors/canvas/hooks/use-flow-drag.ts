import { useReactFlow } from '@xyflow/react';
import { type PointerEvent, useCallback, useEffect, useRef } from 'react';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';

export interface FlowDragHandlers {
  /** 누른 곳(캔버스 좌표) */
  readonly start: (at: CanvasPoint) => void;
  readonly move: (at: CanvasPoint) => void;
  readonly end: () => void;
}

/**
 * 선 위 손잡이(◆) · 이름 끌기. 포인터를 잡아 두고 캔버스 좌표로 알려 준다.
 * 캔버스 이동 · 노드 끌기와 섞이지 않게 누른 이벤트를 멈춘다. 끄는 중에 화면에서 빠지면 리스너만 뗀다
 */
export function useFlowDrag({ start, move, end }: FlowDragHandlers) {
  const { screenToFlowPosition } = useReactFlow();
  const detach = useRef<(() => void) | null>(null);
  useEffect(() => {
    const active = detach;
    return () => active.current?.();
  }, []);
  return useCallback(
    (event: PointerEvent<HTMLElement>) => {
      event.stopPropagation();
      detach.current?.();
      const target = event.currentTarget;
      const toFlow = (pointer: { clientX: number; clientY: number }) =>
        screenToFlowPosition({ x: pointer.clientX, y: pointer.clientY });
      target.setPointerCapture(event.pointerId);
      start(toFlow(event));
      const onMove = (moved: globalThis.PointerEvent) => move(toFlow(moved));
      const remove = () => {
        target.removeEventListener('pointermove', onMove);
        target.removeEventListener('pointerup', onUp);
        target.removeEventListener('pointercancel', onUp);
        detach.current = null;
      };
      const onUp = () => {
        remove();
        end();
      };
      detach.current = remove;
      target.addEventListener('pointermove', onMove);
      target.addEventListener('pointerup', onUp);
      target.addEventListener('pointercancel', onUp);
    },
    [screenToFlowPosition, start, move, end],
  );
}

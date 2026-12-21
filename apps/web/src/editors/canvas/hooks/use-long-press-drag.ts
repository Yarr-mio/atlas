import { type PointerEvent, useRef, useState } from 'react';
import type { PinPoint } from '@/editors/canvas/lib/comment-pins';

/** 이만큼 누르고 있으면 옮기기(CM+1) */
export const LONG_PRESS_MS = 400;

export interface LongPressDrag {
  /** 옮기는 중이면 누른 자리에서 움직인 거리(화면 px) */
  offset: PinPoint | null;
  handlers: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    onPointerCancel: () => void;
  };
  /** 방금 옮기기를 끝냈다: 이어 오는 click은 창 열기가 아니다(한 번 읽으면 지운다) */
  consumeDrag: () => boolean;
}

/** 길게 눌러 끌기: 짧게 누르면 그대로 click, 길게 누른 뒤 놓으면 onDrop(화면 좌표) */
export function useLongPressDrag(
  onDrop: (client: PinPoint) => void,
): LongPressDrag {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<PinPoint | null>(null);
  const dragged = useRef(false);
  const [offset, setOffset] = useState<PinPoint | null>(null);

  const stop = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    start.current = null;
    setOffset(null);
  };

  return {
    offset,
    handlers: {
      onPointerDown: (event) => {
        const at = { x: event.clientX, y: event.clientY };
        const target = event.currentTarget;
        const pointer = event.pointerId;
        start.current = at;
        timer.current = setTimeout(() => {
          target.setPointerCapture(pointer);
          setOffset({ x: 0, y: 0 });
        }, LONG_PRESS_MS);
      },
      onPointerMove: (event) => {
        const from = start.current;
        if (from && offset) {
          setOffset({ x: event.clientX - from.x, y: event.clientY - from.y });
        }
      },
      onPointerUp: (event) => {
        if (offset) {
          dragged.current = true;
          onDrop({ x: event.clientX, y: event.clientY });
        }
        stop();
      },
      onPointerCancel: stop,
    },
    consumeDrag: () => {
      const was = dragged.current;
      dragged.current = false;
      return was;
    },
  };
}

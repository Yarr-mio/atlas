import { type RefObject, useEffect, useState } from 'react';
import { OwnPointer } from '@/editors/canvas/pointers/lib/own-pointer';

/** 캔버스 위 내 포인터를 따라간다. 캔버스를 벗어나거나 탭이 가려지면 없는 것으로 둔다 */
export function useOwnPointer(
  scope: RefObject<HTMLElement | null>,
): OwnPointer {
  const [pointer] = useState(() => new OwnPointer());
  useEffect(() => {
    const canvas = scope.current;
    if (!canvas) {
      return undefined;
    }
    const events = new AbortController();
    const { signal } = events;
    const onMove = ({ clientX, clientY }: PointerEvent) => {
      const { left, top } = canvas.getBoundingClientRect();
      pointer.move({
        client: { x: clientX, y: clientY },
        local: { x: clientX - left, y: clientY - top },
      });
    };
    const leave = () => pointer.leave();
    const onVisibility = () => {
      if (document.hidden) {
        leave();
      }
    };
    canvas.addEventListener('pointermove', onMove, { signal });
    canvas.addEventListener('pointerleave', leave, { signal });
    document.addEventListener('visibilitychange', onVisibility, { signal });
    return () => {
      events.abort();
      leave();
    };
  }, [scope, pointer]);
  return pointer;
}

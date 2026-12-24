import { useReactFlow, useReactFlowStoreApi } from '@xyflow/react';
import { useEffect } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import type { OwnPointer } from '@/editors/canvas/pointers/lib/own-pointer';
import { PointerSender } from '@/editors/canvas/pointers/lib/pointer-sender';

/** 내 포인터가 가리키는 캔버스 좌표를 팀원에게 보낸다. 포인터가 멈춰 있어도 화면을 옮기거나 확대하면 다시 보낸다 */
export function useSendPointer(
  pointer: OwnPointer,
  awareness: Awareness,
  page: string,
): void {
  const { screenToFlowPosition } = useReactFlow();
  const { viewportStore } = useReactFlowStoreApi();
  useEffect(() => {
    const sender = new PointerSender(awareness, page);
    const send = () => {
      const spot = pointer.current();
      if (spot) {
        sender.move(screenToFlowPosition(spot.client));
      } else {
        sender.leave();
      }
    };
    const stopPointer = pointer.subscribe(send);
    const stopViewport = viewportStore.subscribe(send);
    return () => {
      stopPointer();
      stopViewport();
      sender.leave();
    };
  }, [pointer, awareness, page, screenToFlowPosition, viewportStore]);
}

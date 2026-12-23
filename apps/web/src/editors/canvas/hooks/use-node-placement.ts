import { type RefObject, useMemo } from 'react';
import type {
  CanvasBox,
  CanvasView,
} from '@/editors/canvas/hooks/use-canvas-view';
import type {
  CanvasPoint,
  CanvasSize,
} from '@/editors/canvas/lib/canvas-types';
import { findNodeSpot } from '@/editors/canvas/lib/node-spot';

/** 캔버스 밖에서 만드는 새 노드(정책 표 · ERD 테이블)의 자리를 잡고 그 자리로 화면을 옮긴다 */
export interface NodePlacement {
  spotFor(size: CanvasSize): CanvasPoint;
  reveal(box: CanvasBox): void;
}

const ORIGIN = { x: 0, y: 0 } as const;

export function useNodePlacement(
  viewRef: RefObject<CanvasView | null>,
): NodePlacement {
  return useMemo(
    () => ({
      spotFor: (size) => {
        const view = viewRef.current;
        if (!view) {
          return ORIGIN;
        }
        return findNodeSpot({
          occupied: view.nodeBoxes(size),
          visible: view.visibleBox(),
          size,
        });
      },
      reveal: (box) => viewRef.current?.reveal(box),
    }),
    [viewRef],
  );
}

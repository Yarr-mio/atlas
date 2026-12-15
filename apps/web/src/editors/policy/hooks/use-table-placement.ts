import { type RefObject, useMemo } from 'react';
import type {
  CanvasBox,
  CanvasPoint,
  CanvasSize,
  CanvasView,
} from '@/editors/canvas';
import { findTableSpot } from '@/editors/policy/lib/table-placement';

/** 새 표(`＋ 표 추가` · CSV 새 표)의 자리를 잡고 그 자리로 화면을 옮긴다 */
export interface TablePlacement {
  spotFor(size: CanvasSize): CanvasPoint;
  reveal(box: CanvasBox): void;
}

const ORIGIN = { x: 0, y: 0 } as const;

export function useTablePlacement(
  viewRef: RefObject<CanvasView | null>,
): TablePlacement {
  return useMemo(
    () => ({
      spotFor: (size) => {
        const view = viewRef.current;
        if (!view) {
          return ORIGIN;
        }
        return findTableSpot({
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

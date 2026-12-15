import { FlowStepType } from '@polaris/schema';
import { type DragEvent, type RefObject, useCallback } from 'react';
import type { CanvasPoint, CanvasView } from '@/editors/canvas';
import { STEP_DRAG_TYPE } from '@/editors/flow/lib/flow-tools';

function droppedStep(event: DragEvent): FlowStepType | undefined {
  const parsed = FlowStepType.safeParse(
    event.dataTransfer.getData(STEP_DRAG_TYPE),
  );
  return parsed.success ? parsed.data : undefined;
}

/** 도구 모음 단계 도구를 캔버스에 끌어 놓기(FL-4): 놓은 자리에 단계 */
export function useFlowDrop(
  viewRef: RefObject<CanvasView | null>,
  placeStep: (stepType: FlowStepType, at: CanvasPoint) => void,
) {
  const onDragOver = useCallback((event: DragEvent) => {
    if (event.dataTransfer.types.includes(STEP_DRAG_TYPE)) {
      event.preventDefault();
    }
  }, []);
  const onDrop = useCallback(
    (event: DragEvent) => {
      const stepType = droppedStep(event);
      const view = viewRef.current;
      if (!stepType || !view) {
        return;
      }
      event.preventDefault();
      placeStep(
        stepType,
        view.toCanvasPoint({ x: event.clientX, y: event.clientY }),
      );
    },
    [viewRef, placeStep],
  );
  return { onDragOver, onDrop };
}

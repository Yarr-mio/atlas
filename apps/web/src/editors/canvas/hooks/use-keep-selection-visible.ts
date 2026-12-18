import { useReactFlow } from '@xyflow/react';
import { useEffect } from 'react';
import { useCanvasSize } from '@/editors/canvas/hooks/use-canvas-size';
import {
  FOCUS_DURATION_MS,
  VIEW_MARGIN,
} from '@/editors/canvas/lib/canvas-config';
import {
  centerIfHidden,
  selectedBox,
} from '@/editors/canvas/lib/selection-reveal';

/**
 * 캔버스 크기가 바뀌어(오른쪽 패널이 열림 · 창) 하나만 고른 노드 · 선이 가려지면 화면을 옮겨 보여 준다.
 * ReactFlowProvider 안에서 부른다
 */
export function useKeepSelectionVisible(enabled: boolean): void {
  const flow = useReactFlow();
  const { width, height } = useCanvasSize();
  useEffect(() => {
    if (!enabled || width === 0 || height === 0) {
      return;
    }
    const box = selectedBox(flow.getNodes(), flow.getEdges());
    const next = box
      ? centerIfHidden(box, flow.getViewport(), { width, height }, VIEW_MARGIN)
      : null;
    if (next) {
      void flow.setViewport(next, { duration: FOCUS_DURATION_MS });
    }
  }, [enabled, width, height, flow]);
}

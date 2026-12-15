import { useReactFlow } from '@xyflow/react';
import { useCallback } from 'react';
import {
  FIT_VIEW_OPTIONS,
  FOCUS_DURATION_MS,
} from '@/editors/canvas/lib/canvas-config';

/** 노드 하나를 화면에 맞춰 보여 준다(POL-9 ↗). Canvas 안(children)에서 부른다 */
export function useCanvasFocus(): (nodeId: string) => void {
  const { fitView } = useReactFlow();
  return useCallback(
    (nodeId: string) => {
      void fitView({
        ...FIT_VIEW_OPTIONS,
        nodes: [{ id: nodeId }],
        duration: FOCUS_DURATION_MS,
      });
    },
    [fitView],
  );
}

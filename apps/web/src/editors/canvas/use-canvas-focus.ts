import { useReactFlow } from '@xyflow/react';
import { useCallback } from 'react';
import { FOCUS_DURATION_MS } from '@/editors/canvas/canvas-config';

/** 노드 하나를 화면에 맞춰 보여 준다(POL-9 ↗). Canvas 안(children)에서 부른다 */
export function useCanvasFocus(): (nodeId: string) => void {
  const { fitView } = useReactFlow();
  return useCallback(
    (nodeId: string) => {
      void fitView({
        nodes: [{ id: nodeId }],
        duration: FOCUS_DURATION_MS,
        maxZoom: 1,
      });
    },
    [fitView],
  );
}

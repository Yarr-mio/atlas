import { useEffect, useRef } from 'react';
import { useCanvasFocus } from '@/editors/canvas/hooks/use-canvas-focus';

/** 문서를 연 채 다른 `[[문서#이름]]`을 누르면 그 노드로 화면을 옮긴다. 처음 연 노드는 캔버스가 맞춘다 */
export function useFollowFocus(nodeId: string | null): void {
  const focus = useCanvasFocus();
  const shown = useRef(nodeId);
  useEffect(() => {
    if (shown.current !== nodeId) {
      shown.current = nodeId;
      if (nodeId !== null) {
        focus(nodeId);
      }
    }
  }, [nodeId, focus]);
}

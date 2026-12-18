import { useViewportStore, type ViewportStore } from '@xyflow/react';
import type { CanvasSize } from '@/editors/canvas/lib/canvas-types';

const selectWidth = (state: ViewportStore) => state.width;
const selectHeight = (state: ViewportStore) => state.height;

/** 지금 캔버스 크기(화면 px). 오른쪽 패널이 열려 좁아지면 바뀐다. Canvas 안(children)에서 부른다 */
export function useCanvasSize(): CanvasSize {
  const width = useViewportStore(selectWidth);
  const height = useViewportStore(selectHeight);
  return { width, height };
}

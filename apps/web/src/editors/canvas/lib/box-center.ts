import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';
import type {
  CanvasBox,
  CanvasView,
} from '@/editors/canvas/hooks/use-canvas-view';
import { HALF } from '@/shared/geometry';

/** 상자 가운데 점 */
export const boxCenter = (box: CanvasBox): CanvasPoint => ({
  x: box.x + box.width / HALF,
  y: box.y + box.height / HALF,
});

/** 보이는 화면 가운데(캔버스 좌표). 아직 화면이 없으면 null */
export function visibleCenter(view: CanvasView | null): CanvasPoint | null {
  const box = view?.visibleBox();
  return box ? boxCenter(box) : null;
}

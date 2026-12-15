import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';
import type {
  CanvasBox,
  CanvasView,
} from '@/editors/canvas/hooks/use-canvas-view';

// 리뷰(2026-12-17): 공통 캔버스 · 흐름 · 디자인 캔버스가 각자 쓰던 "상자 가운데" · "보이는 화면 가운데" 계산을 한곳에 모았다
const HALF = 2;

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

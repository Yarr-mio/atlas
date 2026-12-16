import { boxCenter, type CanvasBox } from '@/editors/canvas';

/** 상자에 꼭 맞는 마름모의 SVG points(위 · 오른쪽 · 아래 · 왼쪽 꼭짓점). 기준점은 상자 왼쪽 위 */
export function diamondPoints(box: CanvasBox): string {
  const mid = boxCenter(box);
  return [
    [mid.x, box.y],
    [box.x + box.width, mid.y],
    [mid.x, box.y + box.height],
    [box.x, mid.y],
  ].join(' ');
}

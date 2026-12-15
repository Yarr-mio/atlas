/** 선 · 자유선을 누를 수 있는 여유(화면 px). 그려진 선 양쪽으로 이만큼 더 눌린다(결정 4) */
export const LINE_HIT_SLOP = 6;
const SIDES = 2;

/**
 * 그려진 모양만 누르는 노드 표시(결정 4). 이 표시가 있는 노드는 상자(React Flow 노드)가 포인터를 받지 않고
 * 안쪽 SVG 모양이 받는다(screen-node.css)
 */
export const HIT_SHAPE = { 'data-hit-shape': '' } as const;

/** 그려진 선 두께(캔버스 px)에 화면 기준 여유를 양쪽으로 더한 누르는 두께(캔버스 px) */
export function lineHitWidth(strokeWidth: number, zoom: number): number {
  return strokeWidth + (LINE_HIT_SLOP * SIDES) / zoom;
}

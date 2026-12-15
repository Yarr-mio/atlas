import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';

/** 양 끝점(●) 반지름(px) */
const END_RADIUS = 4;

/** 손잡이(◆)를 선 위 점에 둔다. 회전은 자리를 옮긴 뒤에 해야 자리가 돌지 않는다 */
export const diamondAt = (point: CanvasPoint) => ({
  transform: `translate(-50%, -50%) translate(${point.x}px, ${point.y}px) rotate(45deg)`,
});

/** 고른 선의 양 끝점(●) */
export function EdgeEnds({ points }: { points: readonly CanvasPoint[] }) {
  return points.map((point, index) => (
    <circle
      key={index}
      data-testid="canvas-edge-end"
      cx={point.x}
      cy={point.y}
      r={END_RADIUS}
      className="pointer-events-none fill-canvas-connector-selected"
    />
  ));
}

import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { useId } from 'react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { boxSize } from '@/editors/design-canvas/lib/canvas-nodes';
import { nodeOpacity, svgStyle } from '@/editors/design-canvas/lib/node-style';
import { cx } from '@/ui';

/** 화살촉 크기(선 두께 배수) */
const ARROW_SIZE = 4;
const ARROW_PATH = 'M0,0 L4,2 L0,4 z';
const DEFAULT_STROKE_WIDTH = 2;
const HALF = 2;
/** useId 값은 url(#…)에 못 쓰는 글자를 담을 수 있다 */
const NOT_ID = /[^\w-]/g;

/**
 * 직선 · 화살표 · 자유선: 연결선(엣지)이 아니라 점 목록을 가진 노드(SVG polyline).
 * 선 색은 currentColor라 화살촉도 같은 색이다
 */
export function StrokeNode({ stroke }: { stroke: ScreenNodeView }) {
  const marker = `arrow${useId().replace(NOT_ID, '')}`;
  const arrow = stroke.type === ScreenNodeType.enum.arrow;
  const style = svgStyle({ ...stroke.design, fill: undefined });
  return (
    <svg
      role="img"
      aria-label={stroke.name || SCREEN_NODE_LABEL[stroke.type]}
      data-screen-node={stroke.type}
      {...boxSize(stroke)}
      style={{
        ...nodeOpacity(stroke.design),
        ...(stroke.design.strokeColor
          ? { color: stroke.design.strokeColor }
          : {}),
      }}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'block overflow-visible text-text',
      )}
    >
      {arrow && (
        <defs>
          <marker
            id={marker}
            viewBox={`0 0 ${ARROW_SIZE} ${ARROW_SIZE}`}
            refX={ARROW_SIZE}
            refY={ARROW_SIZE / HALF}
            markerWidth={ARROW_SIZE}
            markerHeight={ARROW_SIZE}
            orient="auto-start-reverse"
          >
            <path d={ARROW_PATH} fill="currentColor" />
          </marker>
        </defs>
      )}
      <polyline
        points={(stroke.points ?? []).map((p) => `${p.x},${p.y}`).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={DEFAULT_STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ ...style, stroke: 'currentColor' }}
        {...(arrow ? { markerEnd: `url(#${marker})` } : {})}
      />
    </svg>
  );
}

import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { useViewportStore, type ViewportStore } from '@xyflow/react';
import { useId } from 'react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { boxSize } from '@/editors/design-canvas/lib/canvas-nodes';
import { HIT_SHAPE, lineHitWidth } from '@/editors/design-canvas/lib/hit-area';
import { nodeOpacity, svgStyle } from '@/editors/design-canvas/lib/node-style';
import {
  ARROW_SIZE,
  LINE_STROKE_WIDTH,
} from '@/editors/design-canvas/lib/stroke-style';
import { cx } from '@/ui';
import { HALF } from '@/shared/geometry';

const ARROW_PATH = `M0,0 L${ARROW_SIZE},${ARROW_SIZE / HALF} L0,${ARROW_SIZE} z`;
/** useId 값은 url(#…)에 못 쓰는 글자를 담을 수 있다 */
const NOT_ID = /[^\w-]/g;
const ZOOM_INDEX = 2;
const selectZoom = (state: ViewportStore) => state.transform[ZOOM_INDEX];

/** 화살촉 모양(선 끝에 붙는 SVG marker) */
function ArrowMarker({ id }: { id: string }) {
  return (
    <defs>
      <marker
        id={id}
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
  );
}

/** 누르는 선(보이지 않음): 그려진 선 두께에 화면 기준 몇 px 여유를 더한 두께로 포인터만 받는다(결정 4) */
function StrokeHitLine({
  points,
  strokeWidth,
}: {
  points: string;
  strokeWidth: number;
}) {
  const zoom = useViewportStore(selectZoom);
  return (
    <polyline
      points={points}
      fill="none"
      stroke="transparent"
      strokeWidth={lineHitWidth(strokeWidth, zoom)}
      strokeLinecap="round"
      strokeLinejoin="round"
      pointerEvents="stroke"
    />
  );
}

/**
 * 직선 · 화살표 · 자유선: 연결선(엣지)이 아니라 점 목록을 가진 노드(SVG polyline).
 * 선 색은 currentColor라 화살촉도 같은 색이다. 그려진 선과 화면 기준 몇 px 여유만 눌린다(결정 4)
 */
export function StrokeNode({ stroke }: { stroke: ScreenNodeView }) {
  const marker = `arrow${useId().replace(NOT_ID, '')}`;
  const arrow = stroke.type === ScreenNodeType.enum.arrow;
  const style = svgStyle({ ...stroke.design, fill: undefined });
  const points = (stroke.points ?? []).map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <svg
      role="img"
      aria-label={stroke.name || SCREEN_NODE_LABEL[stroke.type]}
      data-screen-node={stroke.type}
      {...HIT_SHAPE}
      {...boxSize(stroke)}
      style={{
        ...nodeOpacity(stroke.design),
        ...(stroke.design.strokeColor
          ? { color: stroke.design.strokeColor }
          : {}),
      }}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'pointer-events-none block overflow-visible text-text',
      )}
    >
      {arrow && <ArrowMarker id={marker} />}
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={LINE_STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ ...style, stroke: 'currentColor' }}
        {...(arrow ? { markerEnd: `url(#${marker})` } : {})}
      />
      <StrokeHitLine
        points={points}
        strokeWidth={stroke.design.strokeWidth ?? LINE_STROKE_WIDTH}
      />
    </svg>
  );
}

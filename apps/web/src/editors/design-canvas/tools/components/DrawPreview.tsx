import type { ScreenPoint } from '@polaris/doc-model';
import type { ReactNode } from 'react';
import { boxCenter } from '@/editors/canvas';
import {
  MIN_STROKE_POINTS,
  rectBetween,
} from '@/editors/design-canvas/tools/lib/draw-geometry';
import {
  DesignTool,
  type DrawTool,
} from '@/editors/design-canvas/tools/lib/design-tools';

const HALF = 2;

interface Drag {
  readonly first: ScreenPoint;
  readonly last: ScreenPoint;
  readonly points: readonly ScreenPoint[];
}

function shapeOf(tool: DrawTool, { first, last, points }: Drag): ReactNode {
  const box = rectBetween(first, last);
  // 리뷰(2026-12-17): 가운데 계산을 canvas의 boxCenter로 바꿨다
  const mid = boxCenter(box);
  switch (tool) {
    case DesignTool.Rectangle:
      return <rect {...box} />;
    case DesignTool.Ellipse:
      return (
        <ellipse
          cx={mid.x}
          cy={mid.y}
          rx={box.width / HALF}
          ry={box.height / HALF}
        />
      );
    case DesignTool.Diamond:
      return (
        <polygon
          points={[
            [mid.x, box.y],
            [box.x + box.width, mid.y],
            [mid.x, box.y + box.height],
            [box.x, mid.y],
          ].join(' ')}
        />
      );
    case DesignTool.Freehand:
      return <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} />;
    default:
      return <line x1={first.x} y1={first.y} x2={last.x} y2={last.y} />;
  }
}

/** 끄는 동안 그릴 모양 미리보기(화면 좌표, 선택 색 선) */
export function DrawPreview({
  tool,
  points,
}: {
  tool: DrawTool | typeof DesignTool.Text;
  points: readonly ScreenPoint[];
}) {
  const first = points[0];
  const last = points.at(-1);
  if (
    tool === DesignTool.Text ||
    !first ||
    !last ||
    points.length < MIN_STROKE_POINTS
  ) {
    return null;
  }
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full fill-none stroke-canvas-selection stroke-[1.5]"
    >
      {shapeOf(tool, { first, last, points })}
    </svg>
  );
}

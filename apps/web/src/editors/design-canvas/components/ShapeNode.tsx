import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import type { ReactNode } from 'react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { diamondPoints } from '@/editors/design-canvas/lib/diamond';
import { HIT_SHAPE } from '@/editors/design-canvas/lib/hit-area';
import { nodeOpacity, svgStyle } from '@/editors/design-canvas/lib/node-style';
import { cx } from '@/ui';
import { HALF } from '@/shared/geometry';

function geometry(shape: ScreenNodeView): ReactNode {
  const { width: w, height: h } = shape;
  const style = svgStyle(shape.design);
  if (shape.type === ScreenNodeType.enum.ellipse) {
    return (
      <ellipse
        cx={w / HALF}
        cy={h / HALF}
        rx={w / HALF}
        ry={h / HALF}
        style={style}
        pointerEvents="all"
      />
    );
  }
  if (shape.type === ScreenNodeType.enum.diamond) {
    return (
      <polygon
        points={diamondPoints({ x: 0, y: 0, width: w, height: h })}
        style={style}
        pointerEvents="all"
      />
    );
  }
  return (
    <rect
      width={w}
      height={h}
      rx={shape.design.cornerRadius}
      style={style}
      pointerEvents="all"
    />
  );
}

/** 사각형 · 타원 · 마름모(SVG). 디자인 속성이 없으면 흰 채우기 · 회색 선. 그려진 모양만 눌린다(결정 4) */
export function ShapeNode({ shape }: { shape: ScreenNodeView }) {
  return (
    <svg
      role="img"
      aria-label={shape.name || SCREEN_NODE_LABEL[shape.type]}
      data-screen-node={shape.type}
      {...HIT_SHAPE}
      width={shape.width}
      height={shape.height}
      style={nodeOpacity(shape.design)}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'pointer-events-none block overflow-visible fill-surface stroke-border-strong',
      )}
    >
      {geometry(shape)}
    </svg>
  );
}

import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import type { ReactNode } from 'react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { nodeOpacity, svgStyle } from '@/editors/design-canvas/lib/node-style';
import { cx } from '@/ui';

const HALF = 2;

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
      />
    );
  }
  if (shape.type === ScreenNodeType.enum.diamond) {
    const points = [
      [w / HALF, 0],
      [w, h / HALF],
      [w / HALF, h],
      [0, h / HALF],
    ];
    return <polygon points={points.join(' ')} style={style} />;
  }
  return (
    <rect width={w} height={h} rx={shape.design.cornerRadius} style={style} />
  );
}

/** 사각형 · 타원 · 마름모(SVG). 디자인 속성이 없으면 흰 채우기 · 회색 선 */
export function ShapeNode({ shape }: { shape: ScreenNodeView }) {
  return (
    <svg
      role="img"
      aria-label={shape.name || SCREEN_NODE_LABEL[shape.type]}
      data-screen-node={shape.type}
      width={shape.width}
      height={shape.height}
      style={nodeOpacity(shape.design)}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'block overflow-visible fill-surface stroke-border-strong',
      )}
    >
      {geometry(shape)}
    </svg>
  );
}

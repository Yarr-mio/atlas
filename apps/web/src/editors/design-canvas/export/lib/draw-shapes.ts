import type { ScreenNodeView } from '@polaris/doc-model';
import { type ScreenNodeDesign, ScreenNodeType } from '@polaris/schema';
import { strokeDash } from '@/editors/canvas';
import type { ExportTheme } from '@/editors/design-canvas/export/lib/export-theme';
import {
  ARROW_SIZE,
  LINE_STROKE_WIDTH,
} from '@/editors/design-canvas/lib/stroke-style';
import { HALF } from '@/shared/geometry';

/** SVG 도형 선 두께 기본값(속성이 없으면 1) */
const SVG_STROKE_WIDTH = 1;
/** 선은 두 점 이상 */
const MIN_LINE_POINTS = 2;

export interface StrokePaint {
  readonly color: string;
  readonly width: number;
  readonly dash: readonly number[];
}

/** 선 칸 → 칠할 선. 두께가 0이면 그리지 않는다 */
export function strokeOf(
  design: ScreenNodeDesign,
  color: string,
  width: number,
): StrokePaint | null {
  const stroke = design.strokeWidth ?? width;
  return stroke > 0
    ? {
        color: design.strokeColor ?? color,
        width: stroke,
        dash: strokeDash(design),
      }
    : null;
}

export function applyStroke(
  ctx: CanvasRenderingContext2D,
  paint: StrokePaint,
): void {
  ctx.strokeStyle = paint.color;
  ctx.lineWidth = paint.width;
  ctx.setLineDash(paint.dash);
  ctx.stroke();
}

function shapePath(ctx: CanvasRenderingContext2D, node: ScreenNodeView): void {
  const { width: w, height: h } = node;
  ctx.beginPath();
  if (node.type === ScreenNodeType.enum.ellipse) {
    ctx.ellipse(w / HALF, h / HALF, w / HALF, h / HALF, 0, 0, Math.PI * HALF);
  } else if (node.type === ScreenNodeType.enum.diamond) {
    ctx.moveTo(w / HALF, 0);
    ctx.lineTo(w, h / HALF);
    ctx.lineTo(w / HALF, h);
    ctx.lineTo(0, h / HALF);
    ctx.closePath();
  } else {
    ctx.roundRect(0, 0, w, h, node.design.cornerRadius ?? 0);
  }
}

/** 사각형 · 타원 · 마름모(ShapeNode와 같다: 흰 채우기 · 진한 회색 선이 기본) */
export function drawShape(
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  theme: ExportTheme,
): void {
  shapePath(ctx, node);
  ctx.fillStyle = node.design.fill ?? theme.surface;
  ctx.fill();
  const paint = strokeOf(node.design, theme.borderStrong, SVG_STROKE_WIDTH);
  if (paint) {
    applyStroke(ctx, paint);
  }
}

/** 화살촉: 끝점이 꼭짓점, 마지막 선분 방향(StrokeNode marker와 같은 크기) */
function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  paint: StrokePaint,
): void {
  const tip = points[points.length - 1];
  const from = points[points.length - MIN_LINE_POINTS];
  if (!tip || !from) {
    return;
  }
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const length = ARROW_SIZE * paint.width;
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-length, -length / HALF);
  ctx.lineTo(-length, length / HALF);
  ctx.closePath();
  ctx.fillStyle = paint.color;
  ctx.fill();
  ctx.restore();
}

/** 직선 · 화살표 · 자유선(StrokeNode와 같다: 글자색 2px 둥근 선이 기본) */
export function drawStroke(
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  theme: ExportTheme,
): void {
  const points = node.points ?? [];
  const paint = strokeOf(node.design, theme.text, LINE_STROKE_WIDTH);
  if (points.length < MIN_LINE_POINTS || !paint) {
    return;
  }
  ctx.beginPath();
  points.forEach((point, index) =>
    index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y),
  );
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  applyStroke(ctx, paint);
  if (node.type === ScreenNodeType.enum.arrow) {
    drawArrowHead(ctx, points, paint);
  }
}

import type { ScreenNodeView } from '@polaris/doc-model';
import type { ScreenNodeDesign } from '@polaris/schema';
import {
  applyStroke,
  strokeOf,
} from '@/editors/design-canvas/export/lib/draw-shapes';
import type { ExportTheme } from '@/editors/design-canvas/export/lib/export-theme';
import { HALF } from '@/shared/geometry';

/** CSS 테두리 기본 두께(Tailwind `border`) */
const BORDER_WIDTH = 1;

/** 내보낼 때 쓰는 이미지 파일: 파일 id → 읽은 그림 */
export type ExportImages = ReadonlyMap<string, ImageBitmap>;

/** 상자 모양 경로(모서리 반지름 포함) */
function boxPath(
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  inset = 0,
): void {
  ctx.beginPath();
  ctx.roundRect(
    inset,
    inset,
    Math.max(0, node.width - inset * HALF),
    Math.max(0, node.height - inset * HALF),
    Math.max(0, (node.design.cornerRadius ?? 0) - inset),
  );
}

/** CSS 테두리처럼 상자 안쪽에 선을 긋는다 */
function drawBorder(
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  design: ScreenNodeDesign,
  color: string,
): void {
  const paint = strokeOf(design, color, BORDER_WIDTH);
  if (paint) {
    boxPath(ctx, node, paint.width / HALF);
    applyStroke(ctx, paint);
  }
}

/** 프레임(FrameNode와 같다: 흰 바탕 · 옅은 회색 1px 테두리가 기본). 이름표는 상자 밖이라 그리지 않는다 */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  theme: ExportTheme,
): void {
  boxPath(ctx, node);
  ctx.fillStyle = node.design.fill ?? theme.surface;
  ctx.fill();
  drawBorder(ctx, node, node.design, theme.border);
}

/** object-fit: cover처럼 상자를 채우게 가운데를 잘라 그린다 */
function drawCover(
  ctx: CanvasRenderingContext2D,
  image: ImageBitmap,
  node: ScreenNodeView,
): void {
  const scale = Math.max(node.width / image.width, node.height / image.height);
  const width = node.width / scale;
  const height = node.height / scale;
  ctx.drawImage(
    image,
    (image.width - width) / HALF,
    (image.height - height) / HALF,
    width,
    height,
    0,
    0,
    node.width,
    node.height,
  );
}

/**
 * 이미지(ImageNode와 같다): 파일을 상자에 채워 그리고 디자인 속성의 바탕 · 테두리 · 모서리를 따른다.
 * 파일을 못 읽었으면 점선 자리
 */
export function drawImage(
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  theme: ExportTheme,
  images: ExportImages,
): void {
  const image = node.asset === undefined ? undefined : images.get(node.asset);
  if (!image) {
    boxPath(ctx, node);
    ctx.fillStyle = theme.surfaceSubtle;
    ctx.fill();
    drawBorder(
      ctx,
      node,
      { ...node.design, strokeStyle: 'dashed', strokeWidth: BORDER_WIDTH },
      theme.borderStrong,
    );
    return;
  }
  boxPath(ctx, node);
  if (node.design.fill) {
    ctx.fillStyle = node.design.fill;
    ctx.fill();
  }
  ctx.save();
  ctx.clip();
  drawCover(ctx, image, node);
  ctx.restore();
  if (node.design.strokeColor || node.design.strokeWidth) {
    drawBorder(ctx, node, node.design, theme.borderStrong);
  }
}

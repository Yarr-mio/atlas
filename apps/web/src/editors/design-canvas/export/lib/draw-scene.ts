import type { ScreenNodeView } from '@polaris/doc-model';
import type { ScreenNodeType } from '@polaris/schema';
import {
  drawFrame,
  drawImage,
  type ExportImages,
} from '@/editors/design-canvas/export/lib/draw-boxes';
import {
  drawShape,
  drawStroke,
} from '@/editors/design-canvas/export/lib/draw-shapes';
import { drawText } from '@/editors/design-canvas/export/lib/draw-text';
import type {
  ExportScene,
  SceneItem,
} from '@/editors/design-canvas/export/lib/export-scene';
import type { ExportTheme } from '@/editors/design-canvas/export/lib/export-theme';

type DrawNode = (
  ctx: CanvasRenderingContext2D,
  node: ScreenNodeView,
  theme: ExportTheme,
  images: ExportImages,
) => void;

const NOTHING: DrawNode = () => undefined;

/** 종류별 그리기(ScreenNode RENDER와 같은 짝). 그룹은 자기 모양이 없다 */
const DRAW: Readonly<Record<ScreenNodeType, DrawNode>> = {
  frame: drawFrame,
  group: NOTHING,
  rectangle: drawShape,
  ellipse: drawShape,
  diamond: drawShape,
  line: drawStroke,
  arrow: drawStroke,
  freehand: drawStroke,
  text: drawText,
  image: drawImage,
};

function drawItem(
  ctx: CanvasRenderingContext2D,
  { node, x, y, clip }: SceneItem,
  theme: ExportTheme,
  images: ExportImages,
): void {
  ctx.save();
  if (clip) {
    ctx.beginPath();
    ctx.rect(clip.x, clip.y, clip.width, clip.height);
    ctx.clip();
  }
  ctx.globalAlpha = node.design.opacity ?? 1;
  ctx.translate(x, y);
  DRAW[node.type](ctx, node, theme, images);
  ctx.restore();
}

/** 그림 목록을 순서대로(뒤 → 앞) 그린다. 불투명도는 노드마다 따로다(화면처럼 부모 불투명도가 자식에 번지지 않는다) */
export function drawScene(
  ctx: CanvasRenderingContext2D,
  scene: ExportScene,
  theme: ExportTheme,
  images: ExportImages,
): void {
  scene.items.forEach((item) => drawItem(ctx, item, theme, images));
}

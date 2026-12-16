import { drawScene } from '@/editors/design-canvas/export/lib/draw-scene';
import { textFont } from '@/editors/design-canvas/export/lib/draw-text';
import type { ExportScene } from '@/editors/design-canvas/export/lib/export-scene';
import {
  type ExportTheme,
  readExportTheme,
} from '@/editors/design-canvas/export/lib/export-theme';
import {
  loadExportImages,
  type ResolveImageUrl,
} from '@/editors/design-canvas/export/lib/load-images';

const PNG_TYPE = 'image/png';
/** 그림 크기가 0이면 캔버스를 못 만든다 */
const MIN_SIZE = 1;

/** 글자에 쓸 글꼴이 다 받아질 때까지 기다린다(아직 화면에 안 그려진 글꼴도) */
async function loadFonts(scene: ExportScene, theme: ExportTheme) {
  await Promise.all(
    scene.items
      .filter(({ node }) => node.text)
      .map(({ node }) =>
        document.fonts.load(textFont(node.design, theme), node.text),
      ),
  );
}

/**
 * 그림 → PNG 파일(CV-33): 노드 크기 그대로(1px = 캔버스 1px) 바탕 없이 그린다. 글꼴 · 이미지를 먼저 읽는다.
 * 캔버스를 못 만들거나 파일로 못 바꾸면 던진다
 */
export async function renderPng(
  scene: ExportScene,
  resolve: ResolveImageUrl | null,
): Promise<Blob> {
  const theme = readExportTheme();
  const [images] = await Promise.all([
    loadExportImages(scene.items, resolve),
    loadFonts(scene, theme),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(MIN_SIZE, Math.ceil(scene.root.width));
  canvas.height = Math.max(MIN_SIZE, Math.ceil(scene.root.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('PNG를 그릴 캔버스를 만들지 못했다');
  }
  drawScene(ctx, scene, theme, images);
  return new Promise((resolveBlob, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolveBlob(blob) : reject(new Error('PNG로 바꾸지 못했다')),
      PNG_TYPE,
    ),
  );
}

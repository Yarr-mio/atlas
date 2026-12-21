import { canvasPng } from '@/shared/export/lib/canvas-size';
import {
  type AssetImageUrl,
  loadAssetImages,
} from '@/shared/export/lib/load-asset-images';

export type ExportImageUrl = AssetImageUrl;

/** 내보낼 이미지: PNG로 맞춘 파일 내용과 그림 크기(px). Word가 WebP를 못 읽어 모두 PNG로 바꾼다 */
export interface ExportImage {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
}

/** 파일 id → 읽은 이미지. 못 읽은 파일은 없다(자리 표시로 넣는다) */
export type ExportImages = ReadonlyMap<string, ExportImage>;

async function toPng(image: HTMLImageElement): Promise<ExportImage> {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d')?.drawImage(image, 0, 0);
  return {
    bytes: new Uint8Array(await (await canvasPng(canvas)).arrayBuffer()),
    width: image.naturalWidth,
    height: image.naturalHeight,
  };
}

/** 이미지 파일을 읽어 PNG로 맞춘다. 주소를 못 받거나 그림으로 못 읽은 파일은 빼고 계속한다 */
export function loadExportImages(
  assetIds: readonly string[],
  resolve: ExportImageUrl,
): Promise<ExportImages> {
  return loadAssetImages(assetIds, resolve, toPng);
}

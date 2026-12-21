import { canvasPng } from '@/shared/export/lib/canvas-size';

/** 파일 id → 보여 줄 주소(presigned GET) */
export type ExportImageUrl = (assetId: string) => Promise<string>;

/** 내보낼 이미지: PNG로 맞춘 파일 내용과 그림 크기(px). Word가 WebP를 못 읽어 모두 PNG로 바꾼다 */
export interface ExportImage {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
}

/** 파일 id → 읽은 이미지. 못 읽은 파일은 없다(자리 표시로 넣는다) */
export type ExportImages = ReadonlyMap<string, ExportImage>;

/** 캔버스를 더럽히지 않게 CORS로 받는다(파일 저장소가 웹 주소에 GET을 연다) */
const CROSS_ORIGIN = 'anonymous';

async function readPng(url: string): Promise<ExportImage> {
  const image = new Image();
  image.crossOrigin = CROSS_ORIGIN;
  image.src = url;
  await image.decode();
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

/** 이미지 파일을 읽는다. 주소를 못 받거나 그림으로 못 읽은 파일은 빼고 계속한다 */
export async function loadExportImages(
  assetIds: readonly string[],
  resolve: ExportImageUrl,
): Promise<ExportImages> {
  const loaded = await Promise.all(
    assetIds.map(async (assetId) => {
      try {
        return [[assetId, await readPng(await resolve(assetId))] as const];
      } catch {
        return [];
      }
    }),
  );
  return new Map(loaded.flat());
}

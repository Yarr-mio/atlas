import type { ExportImages } from '@/editors/design-canvas/export/lib/draw-boxes';
import type { SceneItem } from '@/editors/design-canvas/export/lib/export-scene';

/** 파일 id → 보여 줄 주소(image-url-context의 ImageUrlResolver) */
export type ResolveImageUrl = (assetId: string) => Promise<string>;

/** 캔버스를 더럽히지 않게 CORS로 받는다(파일 저장소가 웹 주소에 GET을 연다) */
const CROSS_ORIGIN = 'anonymous';

async function loadBitmap(url: string): Promise<ImageBitmap> {
  const image = new Image();
  image.crossOrigin = CROSS_ORIGIN;
  image.src = url;
  await image.decode();
  return createImageBitmap(image);
}

const assetsOf = (items: readonly SceneItem[]) =>
  new Set(
    items
      .map(({ node }) => node.asset)
      .filter((asset): asset is string => asset !== undefined),
  );

/** 파일을 가리키는데 못 읽은 이미지 노드 수(점선 자리로 그려진다). 올리기 전 자리(파일 없음)는 화면과 같아 세지 않는다 */
export const missingImageCount = (
  items: readonly SceneItem[],
  images: ExportImages,
): number =>
  items.filter(
    ({ node }) => node.asset !== undefined && !images.has(node.asset),
  ).length;

/** 그림 안 이미지 파일을 읽는다. 주소가 없거나 못 읽은 파일은 빼고(점선 자리로 그린다) */
export async function loadExportImages(
  items: readonly SceneItem[],
  resolve: ResolveImageUrl | null,
): Promise<ExportImages> {
  if (!resolve) {
    return new Map();
  }
  const loaded = await Promise.all(
    [...assetsOf(items)].map(async (asset) => {
      try {
        return [[asset, await loadBitmap(await resolve(asset))] as const];
      } catch {
        return [];
      }
    }),
  );
  return new Map(loaded.flat());
}

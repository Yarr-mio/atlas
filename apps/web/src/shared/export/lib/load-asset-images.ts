import { withinExportLimit } from '@/shared/export/lib/export-limit';

/** 파일 id → 보여 줄 주소(presigned GET) */
export type AssetImageUrl = (assetId: string) => Promise<string>;

/** 캔버스를 더럽히지 않게 CORS로 받는다(파일 저장소가 웹 주소에 GET을 연다) */
const CROSS_ORIGIN = 'anonymous';

async function decodeImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = CROSS_ORIGIN;
  image.src = url;
  await image.decode();
  return image;
}

/**
 * 파일마다 주소를 받아 그림을 읽고 convert로 바꾼다(PNG 내보내기 · Word · PDF 공통).
 * 주소를 못 받거나 그림으로 못 읽은 파일, 한도 시간 안에 응답하지 않은 파일은 빼고 계속한다(자리 표시로 그린다)
 */
export async function loadAssetImages<T>(
  assetIds: Iterable<string>,
  resolve: AssetImageUrl,
  convert: (image: HTMLImageElement) => Promise<T>,
): Promise<Map<string, T>> {
  const loaded = await Promise.all(
    [...assetIds].map(async (assetId) => {
      try {
        const converted = await withinExportLimit(async () =>
          convert(await decodeImage(await resolve(assetId))),
        );
        return [[assetId, converted] as const];
      } catch {
        return [];
      }
    }),
  );
  return new Map(loaded.flat());
}

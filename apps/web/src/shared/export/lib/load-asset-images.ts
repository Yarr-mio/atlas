import {
  receiveFile,
  type Receiving,
  whileReceiving,
} from '@/shared/export/lib/export-limit';

/** 파일 id → 보여 줄 주소(presigned GET) */
export type AssetImageUrl = (assetId: string) => Promise<string>;

/** 파일을 모두 받는다. 주소나 파일을 못 받은 것, 응답이 오지 않는 것은 뺀다 */
async function receiveAssets(
  assetIds: Iterable<string>,
  resolve: AssetImageUrl,
): Promise<Map<string, Blob>> {
  const files = new Map<string, Blob>();
  const receive = async (assetId: string, receiving: Receiving) => {
    const url = await resolve(assetId);
    receiving.progress();
    files.set(assetId, await receiveFile(url, receiving));
  };
  try {
    await whileReceiving((receiving) =>
      Promise.allSettled([...assetIds].map((id) => receive(id, receiving))),
    );
  } catch {
    // 응답이 멈추면 그때까지 받은 것으로 계속한다
  }
  return new Map(files);
}

/**
 * 파일마다 주소를 받아 그림으로 읽고 convert로 바꾼다(PNG 내보내기 · Word · PDF 공통).
 * 못 받았거나 그림으로 못 읽은 파일은 빼고 계속한다(자리 표시로 그린다)
 */
export async function loadAssetImages<T>(
  assetIds: Iterable<string>,
  resolve: AssetImageUrl,
  convert: (image: ImageBitmap) => T | Promise<T>,
): Promise<Map<string, T>> {
  const files = await receiveAssets(assetIds, resolve);
  const loaded = await Promise.all(
    [...files].map(async ([assetId, file]) => {
      try {
        const image = await createImageBitmap(file);
        return [[assetId, await convert(image)] as const];
      } catch {
        return [];
      }
    }),
  );
  return new Map(loaded.flat());
}

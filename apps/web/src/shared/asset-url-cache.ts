import type { AssetDownload } from '@polaris/schema';
import { type AssetTarget, assetDownload } from '@/shared/asset-upload';

/** 파일 id → 보여 줄 주소(presigned GET) */
export type AssetUrlResolver = (assetId: string) => Promise<string>;

/** 만료 이만큼 전부터는 새 주소를 받는다(ms). 받은 주소로 그림을 다 읽을 여유 */
export const URL_REFRESH_MARGIN_MS = 60_000;

const isFresh = (download: AssetDownload) =>
  Date.parse(download.expiresAt) - URL_REFRESH_MARGIN_MS > Date.now();

/**
 * 같은 파일 주소는 만료(expiresAt)가 가까워질 때까지 한 번만 받는다. 지나면 다시 받는다.
 * 동시에 부르면 요청 하나를 함께 기다리고, 실패한 요청은 버려 다음에 다시 받는다 [디자인 캔버스 · PNG 내보내기 · PRD]
 */
export function cachedDownloadUrls(target: AssetTarget): AssetUrlResolver {
  const cache = new Map<string, Promise<AssetDownload>>();
  const request = (assetId: string) => {
    const pending = assetDownload(target, assetId);
    cache.set(assetId, pending);
    pending.catch(() => {
      if (cache.get(assetId) === pending) {
        cache.delete(assetId);
      }
    });
    return pending;
  };
  return async (assetId) => {
    const cached = cache.get(assetId);
    const download = await (cached ?? request(assetId));
    if (!cached || isFresh(download)) {
      return download.url;
    }
    const current = cache.get(assetId);
    const renewed = current && current !== cached ? current : request(assetId);
    return (await renewed).url;
  };
}

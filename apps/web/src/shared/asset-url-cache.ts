import { type AssetTarget, assetDownload } from '@/shared/asset-upload';

/** 파일 id → 보여 줄 주소(presigned GET) */
export type AssetUrlResolver = (assetId: string) => Promise<string>;

/** 만료 이만큼 전부터는 새 주소를 받는다(ms). 받은 주소로 그림을 다 읽을 여유 */
export const URL_REFRESH_MARGIN_MS = 60_000;

const MS_PER_SECOND = 1000;

/** 받은 주소와, 새로 받아야 하는 단조 시각(performance.now 기준 ms) */
interface CachedUrl {
  url: string;
  staleAt: number;
}

async function fetchUrl(
  target: AssetTarget,
  assetId: string,
): Promise<CachedUrl> {
  const download = await assetDownload(target, assetId);
  return {
    url: download.url,
    staleAt:
      performance.now() +
      download.expiresIn * MS_PER_SECOND -
      URL_REFRESH_MARGIN_MS,
  };
}

const isFresh = (cached: CachedUrl) => cached.staleAt > performance.now();

/**
 * 같은 파일 주소는 만료가 가까워질 때까지 한 번만 받는다. 지나면 다시 받는다.
 * 만료는 받은 순간부터 남은 시간(expiresIn)으로 판단해 PC 시계가 틀려도 맞다(W07 결정 7).
 * 동시에 부르면 요청 하나를 함께 기다리고, 실패한 요청은 버려 다음에 다시 받는다 [디자인 캔버스 · PNG 내보내기 · PRD]
 */
export function cachedDownloadUrls(target: AssetTarget): AssetUrlResolver {
  const cache = new Map<string, Promise<CachedUrl>>();
  const request = (assetId: string) => {
    const pending = fetchUrl(target, assetId);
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

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { type AssetTarget, assetDownloadUrl } from '@/shared/asset-upload';

/** 파일 id → 보여 줄 주소(presigned GET). 없으면 이미지 자리만 그린다 */
export type ImageUrlResolver = (assetId: string) => Promise<string>;

export const ImageUrlContext = createContext<ImageUrlResolver | null>(null);

/** 같은 파일 주소는 한 번만 받는다 */
export function cachedImageUrls(target: AssetTarget): ImageUrlResolver {
  const cache = new Map<string, Promise<string>>();
  return (assetId) => {
    const cached = cache.get(assetId) ?? assetDownloadUrl(target, assetId);
    cache.set(assetId, cached);
    return cached;
  };
}

/** 이미지 노드 파일 주소. 받기 전 · 실패 · 파일 없음은 undefined */
export function useImageUrl(assetId: string | undefined): string | undefined {
  const resolve = useContext(ImageUrlContext);
  const [url, setUrl] = useState<{ id: string; url: string }>();
  useEffect(() => {
    if (!resolve || !assetId) {
      return undefined;
    }
    let live = true;
    resolve(assetId)
      .then((next) => live && setUrl({ id: assetId, url: next }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [resolve, assetId]);
  return url && url.id === assetId ? url.url : undefined;
}

/** 편집기가 문맥에 거는 주소 받기. 올릴 프로젝트가 없으면 없음 */
export function useImageUrlResolver(
  assets: AssetTarget | undefined,
): ImageUrlResolver | null {
  return useMemo(() => (assets ? cachedImageUrls(assets) : null), [assets]);
}

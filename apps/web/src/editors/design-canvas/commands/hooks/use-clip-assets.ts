import type { CopiedAssets } from '@polaris/schema';
import { useCallback, useState } from 'react';
import {
  clipAssetIds,
  needsAssetCopy,
  type PrepareClip,
  withCopiedAssets,
} from '@/editors/design-canvas/commands/lib/clip-assets';
import { type AssetTarget, copyAssets } from '@/shared/asset-upload';

export const pasteImagesFailedMessage = (count: number): string =>
  `이미지 ${count}개를 붙여 넣지 못했습니다`;

const NOTHING_COPIED: CopiedAssets = {};

/**
 * 다른 프로젝트에서 복사한 이미지(W06 결정 9 · AC-PE-07): 붙이기 전에 서버가 이 프로젝트로 파일을 복사하고
 * 새 파일 id로 바꾼다. 복사하지 못한 이미지는 빼고 안내한다. 같은 프로젝트 클립은 그대로 쓴다
 */
export function useClipAssets(assets: AssetTarget | undefined) {
  const [message, setMessage] = useState<string>();
  const prepare = useCallback<PrepareClip>(
    (clip) => {
      if (!needsAssetCopy(clip, assets)) {
        return null;
      }
      return copyAssets(assets, clipAssetIds(clip))
        .catch(() => NOTHING_COPIED)
        .then((copied) => {
          const ready = withCopiedAssets(clip, copied);
          setMessage(
            ready.dropped > 0
              ? pasteImagesFailedMessage(ready.dropped)
              : undefined,
          );
          return ready.clip;
        });
    },
    [assets],
  );
  const clearMessage = useCallback(() => setMessage(undefined), []);
  return { prepare, message, clearMessage };
}

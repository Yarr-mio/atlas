import type { ScreenPoint, ScreenRect } from '@polaris/doc-model';
import { useCallback } from 'react';
import type { AssetTarget } from '@/shared/asset-upload';
import { downscaleImage } from '@/shared/image-downscale';
import { useAssetUpload } from '@/shared/use-asset-upload';

/** 올릴 때 긴 변(CV-4) */
export const IMAGE_MAX_EDGE = 1920;
/** 캔버스에 처음 놓는 이미지의 긴 변(캔버스 px). 원본 비율을 지킨다 */
export const IMAGE_PLACE_EDGE = 320;

const IMAGE_MIME_PREFIX = 'image/';

function shrink(file: File): Promise<File> {
  return downscaleImage(file, IMAGE_MAX_EDGE);
}

/** 놓을 상자: 누른 자리가 왼쪽 위, 긴 변이 IMAGE_PLACE_EDGE를 넘지 않게 줄인 원본 비율 */
async function placedRect(file: File, at: ScreenPoint): Promise<ScreenRect> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    1,
    IMAGE_PLACE_EDGE / Math.max(bitmap.width, bitmap.height),
  );
  const rect = {
    ...at,
    width: Math.round(bitmap.width * scale),
    height: Math.round(bitmap.height * scale),
  };
  bitmap.close();
  return rect;
}

export const imageFiles = (files: Iterable<File>): File[] =>
  [...files].filter((file) => file.type.startsWith(IMAGE_MIME_PREFIX));

export interface ImageInsertInput {
  /** 이미지를 올릴 프로젝트. 없으면 이미지를 넣지 않는다 */
  assets: AssetTarget | undefined;
  /** 그 자리 가장 안쪽 프레임에 이미지 노드를 만든다 */
  addImage: (at: ScreenPoint, rect: ScreenRect, asset: string) => void;
}

const NO_TARGET: AssetTarget = { ws: '', projectKey: '' };

/**
 * 이미지 넣기(CV-4): 끌어 놓기 · 붙여넣기 · 이미지 도구. PNG · JPG · WebP 10MB 이하만(LB-4, 고를 때 막고 안내),
 * 긴 변 1920px로 줄여 올리고 서버 완료 확인을 통과한 파일만 노드로 만든다
 */
export function useImageInsert({ assets, addImage }: ImageInsertInput) {
  const { upload, message, clearMessage, busy } = useAssetUpload(
    assets ?? NO_TARGET,
    { prepare: shrink },
  );
  const insert = useCallback(
    (files: readonly File[], at: ScreenPoint): boolean => {
      if (!assets || files.length === 0) {
        return false;
      }
      void (async () => {
        let next = at;
        for (const file of files) {
          const asset = await upload(file);
          if (asset) {
            const rect = await placedRect(file, next);
            addImage(next, rect, asset.id);
            next = { x: next.x + rect.width, y: next.y };
          }
        }
      })();
      return true;
    },
    [assets, upload, addImage],
  );
  return {
    enabled: assets !== undefined,
    insert,
    message,
    clearMessage,
    busy,
  };
}

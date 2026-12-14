import {
  ASSET_TOO_LARGE_MESSAGE,
  ASSET_TYPE_UNSUPPORTED_MESSAGE,
  type Asset,
  type AssetImageRejection,
  rejectAssetImage,
} from '@polaris/schema';
import { useCallback, useState } from 'react';
import { ApiError } from '@/shared/api-client';
import { type AssetTarget, uploadAsset } from '@/shared/asset-upload';

const REJECTION_MESSAGES: Record<AssetImageRejection, string> = {
  type_unsupported: ASSET_TYPE_UNSUPPORTED_MESSAGE,
  too_large: ASSET_TOO_LARGE_MESSAGE,
};
const FALLBACK_MESSAGE = '사진을 올리지 못했습니다. 다시 시도해 주세요.';

export interface AssetUploadOptions {
  /** 검사를 통과한 원본을 올리기 전에 바꾼다(예: 긴 변 줄이기). 크기 검사는 원본 기준이다(LB-4) */
  prepare?: (file: File) => Promise<File>;
}

/** 이미지 업로드: 고를 때 형식 · 크기를 먼저 막고(LB-4) 통과하면 올린다. 실패하면 undefined와 안내 문구 */
export function useAssetUpload(
  target: AssetTarget,
  { prepare }: AssetUploadOptions = {},
) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const { ws, projectKey } = target;

  const upload = useCallback(
    async (file: File): Promise<Asset | undefined> => {
      const rejection = rejectAssetImage({ mime: file.type, size: file.size });
      if (rejection) {
        setMessage(REJECTION_MESSAGES[rejection]);
        return undefined;
      }
      setBusy(true);
      setMessage(undefined);
      try {
        const prepared = prepare ? await prepare(file) : file;
        return await uploadAsset({ ws, projectKey }, prepared);
      } catch (cause) {
        setMessage(
          cause instanceof ApiError && cause.code
            ? cause.message
            : FALLBACK_MESSAGE,
        );
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [ws, projectKey, prepare],
  );

  const clearMessage = useCallback(() => setMessage(undefined), []);

  return { busy, message, upload, clearMessage };
}

import { HttpStatus } from '@nestjs/common';
import {
  ASSET_TOO_LARGE_MESSAGE,
  ASSET_TYPE_UNSUPPORTED_MESSAGE,
  ASSET_UNVERIFIED_MESSAGE,
  type AssetImageRejection,
  ErrorCode,
} from '@polaris/schema';
import { sha256Hex } from '@/common/crypto/token.ts';
// 리뷰(2026-12-17): 지역 notFound · 그대로 쓰던 404 AppError를 common/errors의 notFoundError로 바꿨다
import { AppError, notFoundError } from '@/common/errors/app-error.ts';

/** 저장 구조 S-10 */
export function s3KeyOf(asset: {
  workspaceId: string;
  projectId: string;
  id: string;
}): string {
  return `${asset.workspaceId}/${asset.projectId}/${asset.id}`;
}

/** 형식 · 크기 한도(LB-4)를 넘은 파일의 거절 */
export const ASSET_REJECTIONS: Record<AssetImageRejection, () => AppError> = {
  type_unsupported: () =>
    new AppError(
      ErrorCode.AssetTypeUnsupported,
      HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      ASSET_TYPE_UNSUPPORTED_MESSAGE,
    ),
  too_large: () =>
    new AppError(
      ErrorCode.AssetTooLarge,
      HttpStatus.PAYLOAD_TOO_LARGE,
      ASSET_TOO_LARGE_MESSAGE,
    ),
};

/** 없는 파일 · 다른 팀 파일을 가리지 않는 같은 404 */
export function assetNotFound(): AppError {
  return notFoundError('파일을 찾을 수 없습니다.');
}

export function assetUnverified(): AppError {
  return new AppError(
    ErrorCode.AssetUnverified,
    HttpStatus.UNPROCESSABLE_ENTITY,
    ASSET_UNVERIFIED_MESSAGE,
  );
}

/** 저장소 객체가 기록한 크기 · sha256과 같은가(업로드 완료 확인, W03 브리핑 결정 8) */
export function storedBytesMatch(
  bytes: Uint8Array | null,
  asset: { size: number; sha256: string },
): boolean {
  return (
    bytes !== null &&
    bytes.byteLength === asset.size &&
    // 리뷰(2026-12-17): sha256 hex를 common/crypto/token의 sha256Hex로 바꿨다
    sha256Hex(bytes) === asset.sha256
  );
}

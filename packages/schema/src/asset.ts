import { z } from 'zod';
import { ProjectParam } from './project.ts';

/** 이미지 하나 최대 크기 10MB (DEC-14 · PRD-12) */
export const ASSET_IMAGE_MAX_BYTES = 10_485_760;

/** 올릴 수 있는 이미지 형식: PNG · JPG · WebP (PRD-12) */
export const ASSET_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;
export type AssetImageMime = (typeof ASSET_IMAGE_MIME_TYPES)[number];

export const ASSET_TOO_LARGE_MESSAGE = '사진 크기를 줄여 주세요.';
export const ASSET_TYPE_UNSUPPORTED_MESSAGE =
  'PNG · JPG · WebP 이미지만 올릴 수 있습니다.';
/** 올린 파일의 크기 · 해시가 업로드 요청과 다르거나 파일이 없다(완료 확인 실패) */
export const ASSET_UNVERIFIED_MESSAGE =
  '사진을 올리지 못했습니다. 다시 시도해 주세요.';

const SHA256_HEX = /^[0-9a-f]{64}$/;
const MIME_MAX = 255;

export function isAssetImageMime(mime: string): mime is AssetImageMime {
  return (ASSET_IMAGE_MIME_TYPES as readonly string[]).includes(mime);
}

export type AssetImageRejection = 'type_unsupported' | 'too_large';

/** 올릴 수 없는 이미지면 이유, 올릴 수 있으면 null. 웹(고를 때)과 API가 같은 규칙을 쓴다 */
export function rejectAssetImage(file: {
  mime: string;
  size: number;
}): AssetImageRejection | null {
  if (!isAssetImageMime(file.mime)) {
    return 'type_unsupported';
  }
  return file.size > ASSET_IMAGE_MAX_BYTES ? 'too_large' : null;
}

/** 형식 · 크기 한도는 서버가 따로 검사해 안내 문구로 거절한다 */
export const CreateAssetInput = z.object({
  mime: z.string().min(1).max(MIME_MAX),
  size: z.int().positive(),
  sha256: z.string().regex(SHA256_HEX),
});
export type CreateAssetInput = z.infer<typeof CreateAssetInput>;

export const AssetParam = ProjectParam.extend({ assetId: z.uuid() });
export type AssetParam = z.infer<typeof AssetParam>;

export const Asset = z.object({
  id: z.uuid(),
  mime: z.string(),
  size: z.int(),
});
export type Asset = z.infer<typeof Asset>;

/** 이 주소로 보내면 S3에 바로 올라간다. headers를 그대로 실어야 서명이 맞는다 */
export const AssetUpload = z.object({
  asset: Asset,
  url: z.url(),
  method: z.literal('PUT'),
  headers: z.record(z.string(), z.string()),
  expiresAt: z.iso.datetime(),
});
export type AssetUpload = z.infer<typeof AssetUpload>;

/** expiresIn: 주소를 만든 순간부터 쓸 수 있는 초. 받는 쪽 시계가 틀려도 이것으로 만료를 판단한다(W07 결정 7) */
export const AssetDownload = z.object({
  url: z.url(),
  expiresAt: z.iso.datetime(),
  expiresIn: z.int().positive(),
});
export type AssetDownload = z.infer<typeof AssetDownload>;

/** 한 번에 다른 프로젝트로 복사할 수 있는 파일 수 */
export const ASSET_COPY_MAX = 100;

/** 같은 팀 다른 프로젝트의 파일을 요청 URL의 프로젝트로 복사한다(W06 결정 9 · AC-PE-07) */
export const CopyAssetsInput = z.object({
  sourceAssetIds: z.array(z.uuid()).min(1).max(ASSET_COPY_MAX),
});
export type CopyAssetsInput = z.infer<typeof CopyAssetsInput>;

/** 원본 파일 id → 새 파일 id */
export const CopiedAssets = z.record(z.uuid(), z.uuid());
export type CopiedAssets = z.infer<typeof CopiedAssets>;

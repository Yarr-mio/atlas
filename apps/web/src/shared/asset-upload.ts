import {
  Asset,
  AssetDownload,
  AssetUpload,
  CopiedAssets,
  type CopyAssetsInput,
  type CreateAssetInput,
} from '@polaris/schema';
import { apiRequest } from '@/shared/api-client';

const HEX_RADIX = 16;
const HEX_BYTE_WIDTH = 2;

export interface AssetTarget {
  ws: string;
  projectKey: string;
}

async function sha256Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await file.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(HEX_RADIX).padStart(HEX_BYTE_WIDTH, '0'),
  ).join('');
}

/** 저장소(S3)가 올리기를 받지 않았다. 서버(API) 문구가 아니므로 화면은 기본 안내를 보인다 */
class StorageUploadError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`storage upload failed: ${status}`);
    this.name = 'StorageUploadError';
    this.status = status;
  }
}

function assetsPath(target: AssetTarget): string {
  return `/workspaces/${encodeURIComponent(target.ws)}/projects/${target.projectKey}/assets`;
}

/**
 * 업로드 주소를 받아 S3에 바로 올리고(presigned PUT, S-10) 서버에 완료 확인을 받는다(W03 결정 8).
 * 확인을 통과한 자산만 돌려준다. 형식 · 크기는 먼저 걸러 둔다
 */
export async function uploadAsset(
  target: AssetTarget,
  file: File,
): Promise<Asset> {
  const input: CreateAssetInput = {
    mime: file.type,
    size: file.size,
    sha256: await sha256Hex(file),
  };
  const upload = await apiRequest(assetsPath(target), AssetUpload, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const response = await fetch(upload.url, {
    method: upload.method,
    headers: upload.headers,
    body: file,
  });
  if (!response.ok) {
    throw new StorageUploadError(response.status);
  }
  return apiRequest(
    `${assetsPath(target)}/${upload.asset.id}/complete`,
    Asset,
    { method: 'POST' },
  );
}

/** 내려받을 주소(presigned GET, 10분). 이미지 표시에 쓴다 */
export async function assetDownloadUrl(
  target: AssetTarget,
  assetId: string,
): Promise<string> {
  const download = await apiRequest(
    `${assetsPath(target)}/${assetId}`,
    AssetDownload,
  );
  return download.url;
}

/** 같은 팀 다른 프로젝트의 파일을 이 프로젝트로 복사한다(다른 프로젝트에 붙인 이미지). 원본 id → 새 id */
export function copyAssets(
  target: AssetTarget,
  sourceAssetIds: readonly string[],
): Promise<CopiedAssets> {
  const input: CopyAssetsInput = { sourceAssetIds: [...sourceAssetIds] };
  return apiRequest(`${assetsPath(target)}/copy`, CopiedAssets, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

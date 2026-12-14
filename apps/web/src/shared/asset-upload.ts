import {
  type Asset,
  AssetUpload,
  type CreateAssetInput,
} from '@polaris/schema';
import { ApiError, apiRequest } from '@/shared/api-client';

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

/** 업로드 주소를 받아 S3에 바로 올린다(presigned PUT, S-10). 형식 · 크기는 먼저 걸러 둔다 */
export async function uploadAsset(
  target: AssetTarget,
  file: File,
): Promise<Asset> {
  const input: CreateAssetInput = {
    mime: file.type,
    size: file.size,
    sha256: await sha256Hex(file),
  };
  const upload = await apiRequest(
    `/workspaces/${encodeURIComponent(target.ws)}/projects/${target.projectKey}/assets`,
    AssetUpload,
    { method: 'POST', body: JSON.stringify(input) },
  );
  const response = await fetch(upload.url, {
    method: upload.method,
    headers: upload.headers,
    body: file,
  });
  if (!response.ok) {
    throw new ApiError(response.status, null, response.statusText);
  }
  return upload.asset;
}

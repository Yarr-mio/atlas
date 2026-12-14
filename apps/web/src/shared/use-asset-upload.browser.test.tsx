import {
  ASSET_IMAGE_MAX_BYTES,
  ASSET_TOO_LARGE_MESSAGE,
  ASSET_TYPE_UNSUPPORTED_MESSAGE,
} from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';
import { useAssetUpload } from '@/shared/use-asset-upload';

const TARGET = { ws: 'acme', projectKey: 'ATLAS' };
const ASSET_ID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const UPLOAD_URL = 'http://s3.test/bucket/key?X-Amz-Signature=abc';

function imageFile(size: number, type: string): File {
  return new File([new Uint8Array(size)], 'photo', { type });
}

function reply(call: ApiCall) {
  if (call.method === HttpMethod.Post) {
    return {
      status: 201,
      body: {
        asset: { id: ASSET_ID, mime: 'image/png', size: 4 },
        url: UPLOAD_URL,
        method: 'PUT',
        headers: { 'content-type': 'image/png' },
        expiresAt: new Date().toISOString(),
      },
    };
  }
  return {};
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useAssetUpload', () => {
  it('10MB를 넘으면 올리지 않고 "사진 크기를 줄여 주세요"', async () => {
    const calls = stubApi(reply);
    const { result, act } = await renderHook(() => useAssetUpload(TARGET));
    let asset: unknown;
    await act(async () => {
      asset = await result.current.upload(
        imageFile(ASSET_IMAGE_MAX_BYTES + 1, 'image/png'),
      );
    });
    expect(asset).toBeUndefined();
    expect(result.current.message).toBe(ASSET_TOO_LARGE_MESSAGE);
    expect(calls).toHaveLength(0);
  });

  it('PNG · JPG · WebP가 아니면 올리지 않는다', async () => {
    const calls = stubApi(reply);
    const { result, act } = await renderHook(() => useAssetUpload(TARGET));
    await act(async () => {
      await result.current.upload(imageFile(4, 'image/gif'));
    });
    expect(result.current.message).toBe(ASSET_TYPE_UNSUPPORTED_MESSAGE);
    expect(calls).toHaveLength(0);
  });

  it('통과하면 업로드 주소를 받아 그 주소로 PUT한다', async () => {
    const calls = stubApi(reply);
    const { result, act } = await renderHook(() => useAssetUpload(TARGET));
    let asset: unknown;
    await act(async () => {
      asset = await result.current.upload(imageFile(4, 'image/png'));
    });
    expect(asset).toMatchObject({ id: ASSET_ID });
    expect(result.current.message).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual([
      HttpMethod.Post,
      HttpMethod.Put,
    ]);
    expect(calls[0]).toMatchObject({
      path: '/workspaces/acme/projects/ATLAS/assets',
      body: { mime: 'image/png', size: 4 },
    });
  });
});

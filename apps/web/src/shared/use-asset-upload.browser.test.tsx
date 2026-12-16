import {
  ASSET_IMAGE_MAX_BYTES,
  ASSET_TOO_LARGE_MESSAGE,
  ASSET_TYPE_UNSUPPORTED_MESSAGE,
  ASSET_UNVERIFIED_MESSAGE,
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

const COMPLETE_PATH = `/workspaces/acme/projects/ATLAS/assets/${ASSET_ID}/complete`;
const ASSET = { id: ASSET_ID, mime: 'image/png', size: 4 };
const SERVER_DETAIL = '잠시 뒤 다시 올려 주세요.';
const FALLBACK_MESSAGE = '사진을 올리지 못했습니다. 다시 시도해 주세요.';

function reply(call: ApiCall) {
  if (call.path === COMPLETE_PATH) {
    return { body: ASSET };
  }
  if (call.method === HttpMethod.Post) {
    return {
      status: 201,
      body: {
        asset: ASSET,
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

  it('통과하면 업로드 주소를 받아 그 주소로 PUT하고 완료 확인을 받는다', async () => {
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
      HttpMethod.Post,
    ]);
    expect(calls[2]?.path).toBe(COMPLETE_PATH);
    expect(calls[0]).toMatchObject({
      path: '/workspaces/acme/projects/ATLAS/assets',
      body: { mime: 'image/png', size: 4 },
    });
  });

  it('완료 확인에 실패하면 자산을 돌려주지 않고 안내한다', async () => {
    stubApi((call) =>
      call.path === COMPLETE_PATH
        ? {
            status: 422,
            body: {
              code: 'asset.unverified',
              detail: ASSET_UNVERIFIED_MESSAGE,
            },
          }
        : reply(call),
    );
    const { result, act } = await renderHook(() => useAssetUpload(TARGET));
    let asset: unknown;
    await act(async () => {
      asset = await result.current.upload(imageFile(4, 'image/png'));
    });
    expect(asset).toBeUndefined();
    expect(result.current.message).toBe(ASSET_UNVERIFIED_MESSAGE);
  });

  it('크기 검사는 원본으로 하고, 올리는 것은 prepare를 거친 파일이다', async () => {
    const calls = stubApi(reply);
    const small = imageFile(2, 'image/png');
    const prepare = vi.fn(() => Promise.resolve(small));
    const { result, act } = await renderHook(() =>
      useAssetUpload(TARGET, { prepare }),
    );
    await act(async () => {
      await result.current.upload(
        imageFile(ASSET_IMAGE_MAX_BYTES + 1, 'image/png'),
      );
    });
    expect(prepare).not.toHaveBeenCalled();
    await act(async () => {
      await result.current.upload(imageFile(4, 'image/png'));
    });
    expect(calls[0]?.body).toMatchObject({ size: 2 });
  });

  it('서버가 code 없이 실패해도 서버 문구를 보인다(리뷰 #27)', async () => {
    stubApi((call) =>
      call.method === HttpMethod.Post && call.path !== COMPLETE_PATH
        ? { status: 503, body: { detail: SERVER_DETAIL } }
        : reply(call),
    );
    const { result, act } = await renderHook(() => useAssetUpload(TARGET));
    await act(async () => {
      await result.current.upload(imageFile(4, 'image/png'));
    });
    expect(result.current.message).toBe(SERVER_DETAIL);
  });

  it('저장소(S3) 올리기가 실패하면 기본 안내를 보인다', async () => {
    stubApi((call) =>
      call.method === HttpMethod.Put ? { status: 403 } : reply(call),
    );
    const { result, act } = await renderHook(() => useAssetUpload(TARGET));
    await act(async () => {
      await result.current.upload(imageFile(4, 'image/png'));
    });
    expect(result.current.message).toBe(FALLBACK_MESSAGE);
  });
});

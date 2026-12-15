import {
  ASSET_IMAGE_MAX_BYTES,
  ASSET_TOO_LARGE_MESSAGE,
  PRD_IMAGE_MAX_EDGE,
  PRD_IMAGE_NODE,
} from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { bodyOf, openPrd } from '@/editors/prd/testing/prd-page';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';

const ASSET_ID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const ASSETS_PATH = '/workspaces/acme/projects/ATLAS/assets';
const WIDE_IMAGE = 3000;
const IMAGE_HEIGHT = 10;
const MEBIBYTE = 1_048_576;
const OVERSIZED_MEBIBYTES = 11;
/** 줄이기 · 해시 · 올리기 · 완료 확인 뒤 넣기까지(느린 CI에서 기본 1초를 넘는다, W06-05 CI) */
const UPLOAD_TIMEOUT_MS = 10_000;

afterEach(() => {
  vi.restoreAllMocks();
});

async function pngOf(width: number, height: number): Promise<File> {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')?.fillRect(0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new File([blob], 'wide.png', { type: 'image/png' });
}

function replyAssets(call: ApiCall) {
  if (call.path === `${ASSETS_PATH}/${ASSET_ID}/complete`) {
    return { body: { id: ASSET_ID, mime: 'image/png', size: 1 } };
  }
  if (call.path === `${ASSETS_PATH}/${ASSET_ID}`) {
    return {
      body: {
        url: 'http://s3.test/image.png',
        expiresAt: new Date().toISOString(),
      },
    };
  }
  if (call.method === HttpMethod.Post) {
    return {
      status: 201,
      body: {
        asset: { id: ASSET_ID, mime: 'image/png', size: 1 },
        url: 'http://s3.test/upload',
        method: 'PUT',
        headers: { 'content-type': 'image/png' },
        expiresAt: new Date().toISOString(),
      },
    };
  }
  return {};
}

function pasteFile(target: Element, file: File): void {
  const data = new DataTransfer();
  data.items.add(file);
  target.dispatchEvent(
    new ClipboardEvent('paste', {
      clipboardData: data,
      bubbles: true,
      cancelable: true,
    }),
  );
}

describe('이미지 (PRD-12 · LB-4 · AC-PE-34)', () => {
  it('10MB를 넘는 이미지는 넣지 않고 "사진 크기를 줄여 주세요"', async () => {
    const calls = stubApi(replyAssets);
    const { doc, screen, editor } = await openPrd();
    const oversized = new File(
      [new Uint8Array(OVERSIZED_MEBIBYTES * MEBIBYTE)],
      'big.png',
      { type: 'image/png' },
    );
    expect(oversized.size).toBeGreaterThan(ASSET_IMAGE_MAX_BYTES);
    pasteFile(editor(1).element(), oversized);
    await expect
      .element(screen.getByText(ASSET_TOO_LARGE_MESSAGE))
      .toBeVisible();
    expect(calls).toHaveLength(0);
    expect(bodyOf(doc, 0)).toEqual([]);
  });

  it('`/이미지`로 고른 3000px 이미지는 긴 변 1920px로 줄여 올리고, 완료 확인 뒤 넣는다', async () => {
    const calls = stubApi(replyAssets);
    const { doc, screen, editor } = await openPrd();
    await editor(1).click();
    await userEvent.keyboard('/이미지{Enter}');
    await userEvent.upload(
      screen.getByLabelText('이미지 파일'),
      await pngOf(WIDE_IMAGE, IMAGE_HEIGHT),
    );

    await expect
      .poll(() => bodyOf(doc, 0).find((node) => node.type === PRD_IMAGE_NODE), {
        timeout: UPLOAD_TIMEOUT_MS,
      })
      .toMatchObject({ attrs: { assetId: ASSET_ID } });
    expect(calls.map((call) => call.path)).toContain(
      `${ASSETS_PATH}/${ASSET_ID}/complete`,
    );
    const put = vi
      .mocked(fetch)
      .mock.calls.find(([, init]) => init?.method === HttpMethod.Put);
    const uploaded = put?.[1]?.body;
    expect(uploaded).toBeInstanceOf(File);
    const bitmap = await createImageBitmap(uploaded as File);
    expect(bitmap.width).toBe(PRD_IMAGE_MAX_EDGE);
  });
});

import {
  ASSET_IMAGE_MAX_BYTES,
  ASSET_TOO_LARGE_MESSAGE,
  PRD_IMAGE_MAX_EDGE,
  PRD_IMAGE_NODE,
} from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { bodyOf, openPrd } from '@/editors/prd/testing/prd-page';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';
import {
  ASSET_ID,
  ASSETS_PATH,
  replyAssets,
} from '@/shared/testing/fake-assets';

const WIDE_IMAGE = 3000;
const IMAGE_HEIGHT = 10;
const MEBIBYTE = 1_048_576;
const OVERSIZED_MEBIBYTES = 11;

afterEach(() => {
  vi.restoreAllMocks();
});

async function pngOf(width: number, height: number): Promise<File> {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')?.fillRect(0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new File([blob], 'wide.png', { type: 'image/png' });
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
      .poll(() => bodyOf(doc, 0).find((node) => node.type === PRD_IMAGE_NODE))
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

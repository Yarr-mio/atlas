import { updateScreenNode } from '@polaris/doc-model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  EXPORT_FAILED_MESSAGE,
  missingImagesMessage,
} from '@/editors/design-canvas/export/hooks/use-png-export';
import { addNode } from '@/editors/design-canvas/testing/add-node';
import { waitForNode } from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { loadWebFont } from '@/shared/fonts';
import { stubApi } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import {
  ASSET_ID,
  ASSETS_PATH,
  downloadBody,
} from '@/shared/testing/fake-assets';
import {
  holdExportLimits,
  shortenExportLimit,
  stickFonts,
} from '@/shared/testing/stuck-fonts';
import {
  FILE_EXPORT_TEST_MS,
  FILE_EXPORT_WAIT_MS,
} from '@/shared/testing/wait-timeout';

vi.setConfig({ testTimeout: FILE_EXPORT_TEST_MS });

const BATANG_FILES = '*gowun-batang*.woff*';
const VIEWPORT = { width: 1280, height: 1000 };
/** 그림으로 못 읽는 파일 주소(CORS · 만료와 같은 결과) */
const BROKEN_IMAGE_URL = 'data:image/png;base64,AAAA';
const ASSETS = { ws: 'acme', projectKey: 'ATLAS' };
const FRAME = { x: 0, y: 0, width: 300, height: 400 };
const BUTTON = { x: 40, y: 300, width: 200, height: 44 };
const IMAGE = { x: 40, y: 60, width: 100, height: 100 };
/** 프레임 안 프레임(내보낼 프레임 기준) */
const INNER = { x: 40, y: 180, width: 120, height: 80 };
/** 안쪽 프레임 오른쪽 밖으로 삐져나온 자식(안쪽 프레임 기준). 안쪽 프레임 가장자리에서 잘려야 한다 */
const OVERFLOW = { x: 60, y: 20, width: 120, height: 40 };
/** 안쪽 프레임 가장자리에서 안 · 밖으로 떨어진 거리(px) */
const EDGE_GAP = 10;
/** 프레임 위에 겹친 최상위 메모(프레임 자식이 아니라 그리지 않는다) */
const MEMO = { x: 10, y: 10, width: 50, height: 50 };
/** 프레임 안 자식이 없는 자리(노드 기준 px) */
const FRAME_EMPTY_SPOT = { x: 220, y: 120 };
const RGB_RED = [255, 0, 0];
const RGB_GREEN = [0, 255, 0];
const RGB_BLUE = [0, 0, 255];
const RGB_WHITE = [255, 255, 255];
const IMAGE_SIZE = 8;
const RGB_LENGTH = 3;
const HEX_BASE = 16;
const HEX_DIGITS = 2;
/** 문서 색 칸 형식(#rrggbb) */
const hexOf = (rgb: readonly number[]) =>
  `#${rgb.map((value) => value.toString(HEX_BASE).padStart(HEX_DIGITS, '0')).join('')}`;
const RED = hexOf(RGB_RED);
const GREEN = hexOf(RGB_GREEN);

function seed(doc: Y.Doc) {
  const frame = addNode(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME,
    name: '공고 목록',
  });
  const button = addNode(doc, {
    type: 'rectangle',
    parent: frame,
    rect: BUTTON,
    name: '저장 버튼',
  });
  updateScreenNode(doc, button, { fill: RED, strokeWidth: 0 });
  addNode(doc, { type: 'image', parent: frame, rect: IMAGE, asset: ASSET_ID });
  const inner = addNode(doc, {
    type: 'frame',
    parent: frame,
    rect: INNER,
    name: '안쪽 프레임',
  });
  const overflow = addNode(doc, {
    type: 'rectangle',
    parent: inner,
    rect: OVERFLOW,
  });
  updateScreenNode(doc, overflow, { fill: RED, strokeWidth: 0 });
  const memo = addNode(doc, { type: 'rectangle', parent: null, rect: MEMO });
  updateScreenNode(doc, memo, { fill: GREEN, strokeWidth: 0 });
  return { frame, button };
}

/** 파란 정사각형 PNG의 data 주소(저장소 주소 대신) */
async function blueImageUrl(): Promise<string> {
  const canvas = new OffscreenCanvas(IMAGE_SIZE, IMAGE_SIZE);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${RGB_BLUE.join(' ')})`;
  ctx.fillRect(0, 0, IMAGE_SIZE, IMAGE_SIZE);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(blob);
  });
}

/** 내려받기를 가로채 파일 내용 · 이름을 남긴다 */
function catchDownload() {
  const files: { blob: Blob; name: string }[] = [];
  let pending: Blob | undefined;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    pending = blob as Blob;
    return 'blob:export';
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    if (pending) {
      files.push({ blob: pending, name: this.download });
    }
  });
  return files;
}

async function pixelsOf(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  return {
    width: bitmap.width,
    height: bitmap.height,
    at: (x: number, y: number) =>
      [...ctx.getImageData(x, y, 1, 1).data].slice(0, RGB_LENGTH),
  };
}

const exportItem = () =>
  page
    .getByRole('menu', { name: '편집 메뉴' })
    .getByRole('menuitem', { name: 'PNG로 내보내기' });

/** 캔버스 노드를 우클릭한다(그 노드가 골라지고 노드 메뉴가 열린다). position은 노드 기준 px */
async function rightClick(
  scope: Locator,
  id: string,
  position: { x: number; y: number },
) {
  await scope
    .getByTestId(`rf__node-${id}`)
    .click({ button: 'right', position });
}

/** 프레임 안에 웹 글꼴로 쓴 글자를 더한다 */
function seedWithWebFont(doc: Y.Doc) {
  const seeded = seed(doc);
  const text = addNode(doc, {
    type: 'text',
    parent: seeded.frame,
    rect: INNER,
    text: '저장',
  });
  updateScreenNode(doc, text, { font: 'gowun_batang' });
  return seeded;
}

/** 화면 설계를 연다 */
async function openCanvas(seedDoc = seed) {
  const { screen, seeded } = await renderCollabDesignCanvas(seedDoc, ['a'], {
    assets: ASSETS,
  });
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded.frame);
  return { scope, seeded };
}

/** 이미지 파일 주소가 url인 화면 설계를 연다 */
async function openWithImage(url: string, seedDoc?: typeof seed) {
  stubApi((call) =>
    call.path === `${ASSETS_PATH}/${ASSET_ID}`
      ? { body: downloadBody(url) }
      : {},
  );
  return openCanvas(seedDoc);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('디자인 캔버스 PNG 내보내기 (CV-33 · AC-PE-35)', () => {
  useViewport(VIEWPORT);

  it('노드 우클릭 메뉴 `PNG로 내보내기`는 그룹 · 프레임에서만 켜지고, 프레임을 내보내면 프레임 크기 PNG가 내려받아진다. 이미지 · 도형은 화면과 같고 프레임 안 프레임이 자식을 자르고 다른 레이어는 없다', async () => {
    const { scope, seeded } = await openWithImage(await blueImageUrl());
    const files = catchDownload();
    await rightClick(scope, seeded.button, { x: 10, y: 10 });
    await expect.element(exportItem()).toBeDisabled();
    await userEvent.keyboard('{Escape}');

    await rightClick(scope, seeded.frame, FRAME_EMPTY_SPOT);
    await expect.element(exportItem()).toBeEnabled();
    await exportItem().click();
    await expect
      .element(page.getByRole('menu', { name: '편집 메뉴' }))
      .not.toBeInTheDocument();

    await vi.waitFor(() => expect(files).toHaveLength(1), {
      timeout: FILE_EXPORT_WAIT_MS,
    });
    const [file] = files;
    expect(file!.name).toBe('공고 목록.png');
    expect(file!.blob.type).toBe('image/png');
    const png = await pixelsOf(file!.blob);
    expect([png.width, png.height]).toEqual([FRAME.width, FRAME.height]);
    expect(png.at(BUTTON.x + BUTTON.width / 2, BUTTON.y + 20)).toEqual(RGB_RED);
    expect(png.at(IMAGE.x + IMAGE.width / 2, IMAGE.y + 50)).toEqual(RGB_BLUE);
    expect(png.at(MEMO.x + 20, MEMO.y + 20)).toEqual(RGB_WHITE);
    const innerRight = INNER.x + INNER.width;
    const overflowY = INNER.y + OVERFLOW.y + OVERFLOW.height / 2;
    expect(png.at(innerRight - EDGE_GAP, overflowY)).toEqual(RGB_RED);
    expect(png.at(innerRight + EDGE_GAP, overflowY)).toEqual(RGB_WHITE);
    expect(page.getByRole('alert').elements()).toEqual([]);
  });

  it('이미지 파일을 못 읽으면 자리 표시로 넣어 PNG는 내려받고, "이미지 N개를 읽지 못해…" 안내를 띄운다', async () => {
    const { scope, seeded } = await openWithImage(BROKEN_IMAGE_URL);
    const files = catchDownload();
    await rightClick(scope, seeded.frame, FRAME_EMPTY_SPOT);
    await exportItem().click();

    await vi.waitFor(() => expect(files).toHaveLength(1), {
      timeout: FILE_EXPORT_WAIT_MS,
    });
    const notice = page.getByRole('alert');
    await expect.element(notice).toHaveTextContent(missingImagesMessage(1));
    const png = await pixelsOf(files[0]!.blob);
    expect(png.at(IMAGE.x + IMAGE.width / 2, IMAGE.y + 50)).not.toEqual(
      RGB_BLUE,
    );
    await notice.getByRole('button').click();
    await expect.element(notice).not.toBeInTheDocument();
  });

  it('글꼴 요청이 응답하지 않으면 알리고, 다시 누르면 내보낸다', async () => {
    await loadWebFont('gowun_batang');
    const fonts = await stickFonts(BATANG_FILES);
    const restoreLimit = shortenExportLimit();
    const files = catchDownload();
    try {
      const { scope, seeded } = await openWithImage(
        await blueImageUrl(),
        seedWithWebFont,
      );
      const exportPng = async () => {
        await rightClick(scope, seeded.frame, FRAME_EMPTY_SPOT);
        await expect.element(exportItem()).toBeEnabled();
        await exportItem().click();
      };
      await exportPng();
      await expect
        .element(page.getByRole('alert'))
        .toHaveTextContent(EXPORT_FAILED_MESSAGE);
      expect(files).toEqual([]);

      fonts.recover();
      restoreLimit();
      await exportPng();
      await vi.waitFor(() => expect(files).toHaveLength(1), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
      expect(page.getByRole('alert').elements()).toEqual([]);
    } finally {
      restoreLimit();
      await fonts.stop();
    }
  });

  it('이미지 주소 요청이 응답하지 않으면 자리 표시로 넣어 내려받고 알린다', async () => {
    const requested = vi.fn(() => new Promise(() => undefined));
    const files = catchDownload();
    stubApi((call) =>
      call.path === `${ASSETS_PATH}/${ASSET_ID}` ? requested() : {},
    );
    const { scope, seeded } = await openCanvas();
    const limits = holdExportLimits();
    try {
      await rightClick(scope, seeded.frame, FRAME_EMPTY_SPOT);
      await exportItem().click();
      await vi.waitFor(() => {
        expect(requested).toHaveBeenCalled();
        expect(limits.waiting()).toBe(1);
      });
      limits.expire();
      await vi.waitFor(() => expect(files).toHaveLength(1), {
        timeout: FILE_EXPORT_WAIT_MS,
      });
      await expect
        .element(page.getByRole('alert'))
        .toHaveTextContent(missingImagesMessage(1));
    } finally {
      limits.restore();
    }
  });
});

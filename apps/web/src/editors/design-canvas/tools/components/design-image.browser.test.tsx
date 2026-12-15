import { addScreenNode, selectScreenNodes } from '@polaris/doc-model';
import {
  ASSET_IMAGE_MAX_BYTES,
  ASSET_TOO_LARGE_MESSAGE,
} from '@polaris/schema';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  flowNode,
  pointIn,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import {
  IMAGE_MAX_EDGE,
  IMAGE_PLACE_EDGE,
} from '@/editors/design-canvas/tools/hooks/use-image-insert';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';

const VIEWPORT = { width: 1280, height: 1000 };
const FRAME = { x: 0, y: 0, width: 390, height: 600 };
const ASSETS = { ws: 'acme', projectKey: 'ATLAS' };
const ASSETS_PATH = '/workspaces/acme/projects/ATLAS/assets';
const ASSET_ID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const WIDE_IMAGE = 3000;
const IMAGE_HEIGHT = 600;
const MEBIBYTE = 1_048_576;
const OVERSIZED_MEBIBYTES = 11;
/** 줄이기 · 해시 · 올리기 · 완료 확인을 거쳐 노드가 생길 때까지(느린 CI에서 기본 1초를 넘는다) */
const UPLOAD_TIMEOUT_MS = 10_000;

const seedFrame = (doc: Y.Doc) =>
  addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME,
    name: '첫 화면',
  })!;

const ofType = (doc: Y.Doc, type: string) =>
  selectScreenNodes(doc).filter((node) => node.type === type);

async function openWithFrame() {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(
    seedFrame,
    ['a'],
    { assets: ASSETS },
  );
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded);
  return {
    doc: docs[0]!,
    frame: seeded,
    scope,
    overlay: scope.getByTestId('draw-overlay'),
  };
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

/** 편집기 안 캔버스 면(붙여넣기 · 끌어 놓기를 받는 곳) */
function canvasPane(scope: Element): Element {
  return scope.querySelector('.react-flow__pane')!;
}

async function pngOf(width: number, height: number): Promise<File> {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d')?.fillRect(0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new File([blob], 'wide.png', { type: 'image/png' });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('디자인 캔버스 이미지 (CV-4 · LB-4 · AC-PE-34)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('10MB를 넘는 이미지를 붙여넣으면 올리지 않고 "사진 크기를 줄여 주세요"', async () => {
    const { doc, scope } = await openWithFrame();
    const calls = stubApi(replyAssets);
    const oversized = new File(
      [new Uint8Array(OVERSIZED_MEBIBYTES * MEBIBYTE)],
      'big.png',
      { type: 'image/png' },
    );
    expect(oversized.size).toBeGreaterThan(ASSET_IMAGE_MAX_BYTES);
    const data = new DataTransfer();
    data.items.add(oversized);
    canvasPane(scope.element()).dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
    await expect.element(page.getByText(ASSET_TOO_LARGE_MESSAGE)).toBeVisible();
    expect(calls).toHaveLength(0);
    expect(ofType(doc, 'image')).toHaveLength(0);
  });

  it('이미지 도구로 고른 3000px 이미지는 긴 변 1920px로 줄여 올리고, 원본 비율로 놓는다', async () => {
    const { doc, scope } = await openWithFrame();
    stubApi(replyAssets);
    await userEvent.upload(
      scope.getByLabelText('이미지 파일'),
      await pngOf(WIDE_IMAGE, IMAGE_HEIGHT),
    );
    await vi.waitFor(() => expect(ofType(doc, 'image')).toHaveLength(1), {
      timeout: UPLOAD_TIMEOUT_MS,
    });
    const [image] = ofType(doc, 'image');
    expect(image).toMatchObject({
      asset: ASSET_ID,
      width: IMAGE_PLACE_EDGE,
      height: (IMAGE_PLACE_EDGE * IMAGE_HEIGHT) / WIDE_IMAGE,
    });
    const put = vi
      .mocked(fetch)
      .mock.calls.find(([, init]) => init?.method === HttpMethod.Put);
    const bitmap = await createImageBitmap(put?.[1]?.body as File);
    expect(bitmap.width).toBe(IMAGE_MAX_EDGE);
  });

  it('프레임 위에 끌어 놓으면 그 프레임 안 이미지가 된다', async () => {
    const { doc, frame, scope } = await openWithFrame();
    stubApi(replyAssets);
    const at = pointIn(flowNode(scope.element(), frame), 0.3, 0.3);
    const data = new DataTransfer();
    data.items.add(await pngOf(200, 100));
    canvasPane(scope.element()).dispatchEvent(
      new DragEvent('drop', {
        dataTransfer: data,
        clientX: at.x,
        clientY: at.y,
        bubbles: true,
        cancelable: true,
      }),
    );
    await vi.waitFor(() => expect(ofType(doc, 'image')).toHaveLength(1), {
      timeout: UPLOAD_TIMEOUT_MS,
    });
    expect(ofType(doc, 'image')[0]).toMatchObject({
      parent: frame,
      width: 200,
      height: 100,
    });
  });
});

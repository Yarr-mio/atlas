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
  clickOnCanvas,
  flowNode,
  pointIn,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import {
  IMAGE_MAX_EDGE,
  IMAGE_PLACE_EDGE,
} from '@/editors/design-canvas/tools/hooks/use-image-insert';
import {
  FRAME_PRESETS,
  frameSizeText,
} from '@/editors/design-canvas/tools/lib/design-tools';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';

const VIEWPORT = { width: 1280, height: 1000 };
const FRAME = { x: 0, y: 0, width: 390, height: 600 };
const UNDO = '{Control>}z{/Control}';
const ASSETS = { ws: 'acme', projectKey: 'ATLAS' };
const ASSETS_PATH = '/workspaces/acme/projects/ATLAS/assets';
const ASSET_ID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const WIDE_IMAGE = 3000;
const IMAGE_HEIGHT = 600;
const MEBIBYTE = 1_048_576;
const OVERSIZED_MEBIBYTES = 11;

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
    ASSETS,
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

describe('디자인 캔버스 빈 화면 · 프레임 추가 (CV-E · CV-2 · AC-PE-01)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('빈 캔버스는 가운데 안내와 `프레임 추가 ⌄`, 도구 모음이 있고 오른쪽 패널은 없다. 고른 크기 4종이 빈 자리 최상위에 생긴다', async () => {
    const { screen, docs } = await renderCollabDesignCanvas(() => undefined);
    const scope = screen.getByTestId('a');
    const empty = scope.getByRole('heading', {
      name: '아직 프레임이 없습니다',
    });
    await expect.element(empty).toBeVisible();
    await expect
      .element(scope.getByRole('toolbar', { name: '디자인 도구' }))
      .toBeVisible();
    expect(scope.getByRole('complementary').query()).toBeNull();
    await expect
      .element(scope.getByRole('button', { name: 'UI 에셋' }))
      .toBeDisabled();
    await expect
      .element(scope.getByRole('button', { name: '미리보기' }))
      .toBeDisabled();

    const [first, ...rest] = FRAME_PRESETS;
    await scope.getByRole('button', { name: '프레임 추가' }).last().click();
    await page.getByRole('menuitem', { name: frameSizeText(first!) }).click();
    await expect.element(empty).not.toBeInTheDocument();
    for (const preset of rest) {
      await scope.getByRole('button', { name: '프레임 추가' }).first().click();
      await page.getByRole('menuitem', { name: frameSizeText(preset) }).click();
    }

    await vi.waitFor(() => expect(ofType(docs[0]!, 'frame')).toHaveLength(4));
    const frames = ofType(docs[0]!, 'frame');
    expect(frames.map((f) => [f.width, f.height])).toEqual(
      FRAME_PRESETS.map((p) => [p.width, p.height]),
    );
    expect(frames.every((f) => f.parent === null)).toBe(true);
    frames.slice(1).forEach((frame, index) => {
      const before = frames[index]!;
      expect(frame.x).toBeGreaterThan(before.x + before.width);
    });
    expect(frames.map((f) => f.name)).toEqual([
      '화면 1',
      '화면 2',
      '화면 3',
      '화면 4',
    ]);
    await vi.waitFor(() =>
      expect(flowNode(scope.element(), frames[3]!.id).classList).toContain(
        'selected',
      ),
    );
  });

  it('F를 누르면 도구 모음의 프레임 크기 메뉴가 열린다', async () => {
    await openWithFrame();
    await userEvent.keyboard('f');
    await expect
      .element(
        page.getByRole('menuitem', { name: frameSizeText(FRAME_PRESETS[2]!) }),
      )
      .toBeVisible();
  });
});

describe('디자인 캔버스 텍스트 (CV-5)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('T로 누른 자리에서 바로 한글을 입력하고 Enter로 끝내면 프레임 자식 텍스트가 되고, ⌘Z 한 번에 사라진다', async () => {
    const { doc, frame, scope, overlay } = await openWithFrame();
    await userEvent.keyboard('t');
    await clickOnCanvas(
      overlay,
      pointIn(flowNode(scope.element(), frame), 0.2, 0.3),
    );
    const field = scope.getByRole('textbox', { name: '텍스트 내용' });
    expect(document.activeElement).toBe(field.element());
    await userEvent.keyboard('공고 목록');

    field.element().dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing: true,
        bubbles: true,
      }),
    );
    await expect.element(field).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect.element(field).not.toBeInTheDocument();

    await vi.waitFor(() => expect(ofType(doc, 'text')).toHaveLength(1));
    const [text] = ofType(doc, 'text');
    expect(text).toMatchObject({ text: '공고 목록', parent: frame });
    await expect
      .element(scope.getByText('공고 목록', { exact: true }))
      .toBeVisible();
    await expect
      .element(scope.getByRole('button', { name: '선택' }))
      .toHaveAttribute('aria-pressed', 'true');

    await userEvent.keyboard(UNDO);
    await vi.waitFor(() => expect(ofType(doc, 'text')).toHaveLength(0));
  });

  it('빈 채로 끝내면 만들지 않고, 더블클릭으로 고친 글을 비우면 텍스트를 지운다', async () => {
    const { doc, frame, scope, overlay } = await openWithFrame();
    await userEvent.keyboard('t');
    await clickOnCanvas(
      overlay,
      pointIn(flowNode(scope.element(), frame), 0.2, 0.3),
    );
    await userEvent.keyboard('{Escape}');
    expect(ofType(doc, 'text')).toHaveLength(0);

    const id = addScreenNode(doc, {
      type: 'text',
      parent: frame,
      rect: { x: 20, y: 300, width: 160, height: 24 },
      text: '저장한 공고',
    })!;
    await waitForNode(scope.element(), id);
    await scope.getByText('저장한 공고').dblClick();
    const field = scope.getByRole('textbox', { name: '텍스트 내용' });
    await expect.element(field).toHaveValue('저장한 공고');
    await field.fill('');
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(ofType(doc, 'text')).toHaveLength(0));
  });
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
    await vi.waitFor(() => expect(ofType(doc, 'image')).toHaveLength(1));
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
    await vi.waitFor(() => expect(ofType(doc, 'image')).toHaveLength(1));
    expect(ofType(doc, 'image')[0]).toMatchObject({
      parent: frame,
      width: 200,
      height: 100,
    });
  });
});

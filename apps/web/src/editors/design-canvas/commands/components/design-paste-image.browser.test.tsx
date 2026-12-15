import { addScreenNode, selectScreenNodes } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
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
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { pasteImagesFailedMessage } from '@/editors/design-canvas/commands/hooks/use-clip-assets';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { type ApiCall, stubApi } from '@/shared/testing/stub-api';

const VIEWPORT = { width: 1400, height: 1000 };
const SOURCE = { ws: 'acme', projectKey: 'ATLAS' };
const TARGET = { ws: 'acme', projectKey: 'ORBIT' };
const SOURCE_ASSET = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const COPIED_ASSET = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a6c';
const IMAGE_NAME = '사진';
const RECT_NAME = '버튼';
const TARGET_FRAME = '도착 화면';
const NOT_FOUND = 404;
const IMAGE_EDGE = 40;

const assetsPath = (target: typeof SOURCE) =>
  `/workspaces/${target.ws}/projects/${target.projectKey}/assets`;
const COPY_PATH = `${assetsPath(TARGET)}/copy`;

const rowOf = (scope: Locator, name: string) =>
  scope.getByRole('tree').getByRole('treeitem', { name, exact: true });
const named = (doc: Y.Doc, name: string) =>
  selectScreenNodes(doc).filter((node) => node.name === name);

function seedSource(doc: Y.Doc) {
  const frame = addScreenNode(doc, {
    type: ScreenNodeType.enum.frame,
    parent: null,
    rect: { x: 0, y: 0, width: 390, height: 600 },
    name: '공고 목록',
  })!;
  addScreenNode(doc, {
    type: ScreenNodeType.enum.image,
    parent: frame,
    rect: { x: 40, y: 40, width: 120, height: 80 },
    name: IMAGE_NAME,
    asset: SOURCE_ASSET,
  });
  addScreenNode(doc, {
    type: ScreenNodeType.enum.rectangle,
    parent: frame,
    rect: { x: 200, y: 40, width: 100, height: 60 },
    name: RECT_NAME,
  });
  return frame;
}

function seedTarget(doc: Y.Doc) {
  return addScreenNode(doc, {
    type: ScreenNodeType.enum.frame,
    parent: null,
    rect: { x: 0, y: 0, width: 390, height: 600 },
    name: TARGET_FRAME,
  });
}

async function pngUrl(): Promise<string> {
  const canvas = new OffscreenCanvas(IMAGE_EDGE, IMAGE_EDGE);
  canvas.getContext('2d')?.fillRect(0, 0, IMAGE_EDGE, IMAGE_EDGE);
  return URL.createObjectURL(await canvas.convertToBlob({ type: 'image/png' }));
}

/** 원본 · 복사본 파일 주소와 복사 요청에 답한다. copy가 null이면 복사를 404로 거절한다 */
function replyAssets(urls: Record<string, string>, copy: object | null) {
  return (call: ApiCall) => {
    if (call.path === COPY_PATH) {
      return copy ? { body: copy } : { status: NOT_FOUND, body: {} };
    }
    const url = urls[call.path];
    return url
      ? { body: { url, expiresAt: new Date().toISOString() } }
      : { status: NOT_FOUND, body: {} };
  };
}

/** 원본 화면 설계에서 사진 · 버튼을 고르고 ⌘C, 다른 프로젝트 화면 설계의 프레임을 고르고 ⌘V */
async function copyToOtherProject() {
  const source = await renderCollabDesignCanvas(seedSource, ['a'], {
    assets: SOURCE,
  });
  const from = source.screen.getByTestId('a');
  await rowOf(from, IMAGE_NAME).click();
  await rowOf(from, RECT_NAME).click({ modifiers: ['Shift'] });
  await userEvent.keyboard('{Control>}c{/Control}');

  const other = await renderCollabDesignCanvas(seedTarget, ['b'], {
    assets: TARGET,
  });
  const to = other.screen.getByTestId('b');
  await rowOf(to, TARGET_FRAME).click();
  await userEvent.keyboard('{Control>}v{/Control}');
  return { sourceDoc: source.docs[0]!, doc: other.docs[0]!, to };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('다른 프로젝트에 붙인 이미지 (W06 결정 9 · AC-PE-07)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('다른 프로젝트에 붙이면 서버가 파일을 복사하고, 새 파일로 이미지가 보인다', async () => {
    const copiedUrl = await pngUrl();
    const calls = stubApi(
      replyAssets(
        {
          [`${assetsPath(SOURCE)}/${SOURCE_ASSET}`]: await pngUrl(),
          [`${assetsPath(TARGET)}/${COPIED_ASSET}`]: copiedUrl,
        },
        { [SOURCE_ASSET]: COPIED_ASSET },
      ),
    );
    const { doc, to } = await copyToOtherProject();

    await vi.waitFor(() => expect(named(doc, IMAGE_NAME)).toHaveLength(1));
    expect(named(doc, IMAGE_NAME)[0]).toMatchObject({ asset: COPIED_ASSET });
    expect(named(doc, RECT_NAME)).toHaveLength(1);
    expect(calls.find((call) => call.path === COPY_PATH)?.body).toEqual({
      sourceAssetIds: [SOURCE_ASSET],
    });
    const image = to.getByRole('img', { name: IMAGE_NAME });
    await expect
      .poll(() => image.element().querySelector('img')?.getAttribute('src'))
      .toBe(copiedUrl);
    await expect
      .poll(() => image.element().querySelector('img')?.naturalWidth)
      .toBe(IMAGE_EDGE);
  });

  it('복사하지 못한 이미지는 빼고 붙이고 "이미지 1개를 붙여 넣지 못했습니다"', async () => {
    stubApi(replyAssets({}, null));
    const { doc } = await copyToOtherProject();

    await vi.waitFor(() => expect(named(doc, RECT_NAME)).toHaveLength(1));
    expect(named(doc, IMAGE_NAME)).toHaveLength(0);
    await expect
      .element(page.getByText(pasteImagesFailedMessage(1)))
      .toBeVisible();
  });

  it('같은 프로젝트에 붙이면 복사하지 않고 같은 파일을 쓴다', async () => {
    const calls = stubApi(
      replyAssets(
        { [`${assetsPath(SOURCE)}/${SOURCE_ASSET}`]: await pngUrl() },
        null,
      ),
    );
    const source = await renderCollabDesignCanvas(seedSource, ['a'], {
      assets: SOURCE,
    });
    const scope = source.screen.getByTestId('a');
    const doc = source.docs[0]!;
    await rowOf(scope, IMAGE_NAME).click();
    await userEvent.keyboard('{Control>}c{/Control}');
    await userEvent.keyboard('{Control>}v{/Control}');

    await vi.waitFor(() => expect(named(doc, IMAGE_NAME)).toHaveLength(2));
    expect(
      named(doc, IMAGE_NAME).every((node) => node.asset === SOURCE_ASSET),
    ).toBe(true);
    expect(calls.some((call) => call.path === COPY_PATH)).toBe(false);
  });
});

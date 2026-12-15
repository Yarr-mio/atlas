import { addScreenNode, selectScreenNodes } from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  clickOnCanvas,
  flowNode,
  pointIn,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { frameSizeText } from '@/editors/design-canvas/tools/lib/design-tools';
import { FRAME_PRESETS } from '@/editors/design-canvas/lib/frame-presets';
import { UNDO_KEYS } from '@/shared/testing/keys';

const VIEWPORT = { width: 1280, height: 1000 };
const FRAME = { x: 0, y: 0, width: 390, height: 600 };
const ASSETS = { ws: 'acme', projectKey: 'ATLAS' };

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

describe('디자인 캔버스 빈 화면 · 프레임 추가 (CV-E · CV-2 · AC-PE-01)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('빈 캔버스는 가운데 안내와 `프레임 추가 ⌄`, 도구 모음이 있고 오른쪽 패널은 없다. 빈 캔버스 단추 · 도구 모음 프레임 도구로 고른 크기 4종이 빈 자리 최상위에 생긴다', async () => {
    const { screen, docs } = await renderCollabDesignCanvas(() => undefined);
    const scope = screen.getByTestId('a');
    const empty = scope.getByRole('heading', {
      name: '아직 프레임이 없습니다',
    });
    await expect.element(empty).toBeVisible();
    await expect
      .element(scope.getByRole('toolbar', { name: '디자인 도구' }))
      .toBeVisible();
    expect(
      scope
        .getByRole('complementary')
        .all()
        .map((panel) => panel.element().getAttribute('aria-label')),
    ).toEqual(['레이어 열']);
    await expect
      .element(scope.getByRole('button', { name: 'UI 에셋' }))
      .toBeDisabled();
    await expect
      .element(scope.getByRole('button', { name: '미리보기' }))
      .toBeDisabled();

    const [first, ...rest] = FRAME_PRESETS;
    await scope.getByRole('button', { name: '프레임 추가' }).click();
    await page.getByRole('menuitem', { name: frameSizeText(first) }).click();
    await expect.element(empty).not.toBeInTheDocument();
    const frameTool = scope
      .getByRole('toolbar', { name: '디자인 도구' })
      .getByRole('button', { name: '프레임', exact: true });
    for (const preset of rest) {
      await frameTool.click();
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
        page.getByRole('menuitem', { name: frameSizeText(FRAME_PRESETS[2]) }),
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
    await vi.waitFor(() =>
      expect(flowNode(scope.element(), text!.id).textContent).toBe('공고 목록'),
    );
    const box = flowNode(scope.element(), text!.id).querySelector(
      '[data-screen-node]',
    )!;
    expect(box.scrollHeight).toBeLessThanOrEqual(box.clientHeight);
    await expect
      .element(scope.getByRole('button', { name: '선택' }))
      .toHaveAttribute('aria-pressed', 'true');

    await userEvent.keyboard(UNDO_KEYS);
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
    await userEvent.dblClick(
      flowNode(scope.element(), id).querySelector('[data-screen-node]')!,
    );
    const field = scope.getByRole('textbox', { name: '텍스트 내용' });
    await expect.element(field).toHaveValue('저장한 공고');
    await field.fill('');
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => expect(ofType(doc, 'text')).toHaveLength(0));
  });
});

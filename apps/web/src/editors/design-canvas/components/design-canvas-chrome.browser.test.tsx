import { addScreenNode } from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type * as Y from 'yjs';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';

/** 노트북 창(X2) */
const VIEWPORT = { width: 1280, height: 800 };
/** 1280×800 앱에서 문서 화면 자리: 사이드바(256px) · 위 막대(52px)를 뺀 크기 */
const DOCUMENT_BOX = { width: 1024, height: 748 };
/** 레이어 열(240px) · 오른쪽 패널(360px)이 열렸을 때 캔버스 폭 */
const CANVAS_WIDTH = 424;
const FRAME = { x: 0, y: 0, width: 390, height: 600 };
const BUTTON = { x: 40, y: 80, width: 120, height: 40 };

function seed(doc: Y.Doc) {
  const frame = addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME,
  })!;
  addScreenNode(doc, {
    type: 'rectangle',
    parent: frame,
    rect: BUTTON,
    name: '신청 버튼',
  });
}

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const inside = (outer: DOMRect, inner: DOMRect) =>
  inner.left >= outer.left &&
  inner.top >= outer.top &&
  inner.right <= outer.right &&
  inner.bottom <= outer.bottom;

function panelOf(element: Element): DOMRect {
  const panel = element.closest('.react-flow__panel');
  if (!panel) {
    throw new Error('떠 있는 막대가 아니다');
  }
  return panel.getBoundingClientRect();
}

describe('디자인 캔버스 막대 배치 (W07-fix2 · X2)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('1280×800에서 레이어 열 + 패널이 열려도 도구 모음 · 확대 조절 · 위 막대가 서로 가리지 않는다', async () => {
    const { screen } = await renderCollabDesignCanvas(seed, ['a'], {
      box: DOCUMENT_BOX,
    });
    const a = screen.getByTestId('a');
    const button = a.getByRole('img', { name: '신청 버튼' });
    await button.click({ position: { x: 10, y: 10 } });
    await expect
      .element(a.getByRole('complementary', { name: '신청 버튼' }))
      .toBeVisible();
    await expect
      .element(a.getByRole('complementary', { name: '레이어 열' }))
      .toBeVisible();

    const canvas = a.getByTestId('rf__wrapper').element();
    await vi.waitFor(() =>
      expect(canvas.getBoundingClientRect().width).toBe(CANVAS_WIDTH),
    );
    const shown = canvas.getBoundingClientRect();
    const toolbar = a.getByRole('toolbar', { name: '디자인 도구' }).element();
    const zoom = panelOf(a.getByLabelText('확대 비율').element());
    const topBar = panelOf(
      a.getByRole('button', { name: '미리보기' }).element(),
    );
    const tools = [...toolbar.querySelectorAll('button')].map((each) =>
      each.getBoundingClientRect(),
    );

    for (const box of [toolbar.getBoundingClientRect(), zoom, topBar]) {
      expect(inside(shown, box)).toBe(true);
    }
    expect(overlaps(zoom, topBar)).toBe(false);
    for (const tool of tools) {
      expect(overlaps(tool, zoom)).toBe(false);
      expect(overlaps(tool, topBar)).toBe(false);
    }
  });

  it('위 막대는 UI 에셋 · 미리보기 · ?만 있고, 빈 캔버스 가운데에 `프레임 추가`가 있다. 빈 레이어 열은 "레이어 없음"', async () => {
    const { screen } = await renderCollabDesignCanvas(() => undefined);
    const a = screen.getByTestId('a');
    const addFrame = a.getByRole('button', { name: '프레임 추가' });
    await expect.element(addFrame).toBeVisible();
    expect(addFrame.all()).toHaveLength(1);
    expect(addFrame.element().closest('.react-flow__panel')).toBeNull();
    await expect.element(a.getByText('아직 프레임이 없습니다')).toBeVisible();
    const topBar = a
      .getByRole('button', { name: '미리보기' })
      .element()
      .closest('.react-flow__panel')!;
    expect(
      [...topBar.querySelectorAll('button')].map(
        (each) => each.getAttribute('aria-label') ?? each.textContent,
      ),
    ).toEqual(['UI 에셋', '미리보기', '단축키 표']);
    await expect
      .element(
        a
          .getByRole('complementary', { name: '레이어 열' })
          .getByText('레이어 없음'),
      )
      .toBeVisible();
  });
});

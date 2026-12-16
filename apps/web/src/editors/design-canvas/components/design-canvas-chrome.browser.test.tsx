import {
  addScreenNode,
  setStartScreen,
  updateScreenNode,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { FRAME_LABEL_ATTRIBUTE } from '@/editors/design-canvas/selection';
import { waitForNode } from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { useViewport } from '@/shared/testing/viewport';
import { overlaps } from '@/shared/testing/rect';

/** 노트북 창(X2) */
const VIEWPORT = { width: 1280, height: 800 };
/** 1280×800 앱에서 문서 화면 자리: 사이드바(256px) · 위 막대(52px)를 뺀 크기 */
const DOCUMENT_BOX = { width: 1024, height: 748 };
/** 레이어 열(240px) · 오른쪽 패널(360px)이 열렸을 때 캔버스 폭 */
const CANVAS_WIDTH = 424;
const FRAME = { x: 0, y: 0, width: 390, height: 600 };
const BUTTON = { x: 40, y: 80, width: 120, height: 40 };
/** 넓은 창(1440×900)에서 문서 화면 자리 */
const WIDE_VIEWPORT = { width: 1440, height: 900 };
const WIDE_BOX = { width: 1184, height: 848 };
/** 처음 맞춤이 높이로 정해지는 모바일 화면 두 개(AL-01 · AL-02) */
const SCREEN_A = { x: 0, y: 0, width: 390, height: 844 };
const SCREEN_B = { x: 470, y: 0, width: 390, height: 844 };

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

const inside = (outer: DOMRect, inner: DOMRect) =>
  inner.left >= outer.left &&
  inner.top >= outer.top &&
  inner.right <= outer.right &&
  inner.bottom <= outer.bottom;

function seedScreens(doc: Y.Doc) {
  const first = addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: SCREEN_A,
    name: '공고 목록',
  })!;
  updateScreenNode(doc, first, { screenId: 'SCR-010' });
  setStartScreen(doc, first);
  const second = addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: SCREEN_B,
    name: '공고 상세',
  })!;
  updateScreenNode(doc, second, { screenId: 'SCR-020' });
  return first;
}

function panelOf(element: Element): DOMRect {
  const panel = element.closest('.react-flow__panel');
  if (!panel) {
    throw new Error('떠 있는 막대가 아니다');
  }
  return panel.getBoundingClientRect();
}

/** 프레임 이름표가 위 막대 · 확대 조절과 겹치지 않는다 */
function expectLabelsClear(scope: Locator) {
  const zoom = panelOf(scope.getByLabelText('확대 비율').element());
  const topBar = panelOf(
    scope.getByRole('button', { name: '미리보기' }).element(),
  );
  const labels = [
    ...scope.element().querySelectorAll(`[${FRAME_LABEL_ATTRIBUTE}]`),
  ].map((label) => label.getBoundingClientRect());
  expect(labels).toHaveLength(2);
  for (const label of labels) {
    expect(overlaps(label, zoom)).toBe(false);
    expect(overlaps(label, topBar)).toBe(false);
  }
}

describe('디자인 캔버스 처음 맞춤 위 여백 (W08-fix1 · 결정 10 · D5)', () => {
  useViewport(WIDE_VIEWPORT);

  it('처음 맞춤 · `맞춤` 뒤 프레임 이름표가 위 막대 · 확대 조절 아래로 보인다', async () => {
    const { screen, seeded } = await renderCollabDesignCanvas(
      seedScreens,
      ['a'],
      { box: WIDE_BOX },
    );
    const a = screen.getByTestId('a');
    await waitForNode(a.element(), seeded);
    await vi.waitFor(() => expectLabelsClear(a));

    await a.getByRole('button', { name: '확대', exact: true }).click();
    await a.getByRole('button', { name: '맞춤' }).click();
    await vi.waitFor(() => expectLabelsClear(a));
  });
});

describe('디자인 캔버스 막대 배치 (W07-fix2 · X2)', () => {
  useViewport(VIEWPORT);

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

  it('오른쪽 패널이 열린 좁은 캔버스에서 `UI 에셋` 창 전체가 캔버스 안에 있고 확대 조절에 가리지 않는다 (W08-fix1 · 결정 4)', async () => {
    const { screen } = await renderCollabDesignCanvas(seed, ['a'], {
      box: DOCUMENT_BOX,
    });
    const a = screen.getByTestId('a');
    await a.getByRole('button', { name: 'UI 에셋' }).click();
    const assets = a.getByRole('dialog', { name: 'UI 에셋' });
    await expect.element(assets).toBeVisible();
    await a
      .getByRole('img', { name: '신청 버튼' })
      .click({ position: { x: 10, y: 10 } });
    await expect
      .element(a.getByRole('complementary', { name: '신청 버튼' }))
      .toBeVisible();

    const canvas = a.getByTestId('rf__wrapper').element();
    await vi.waitFor(() =>
      expect(canvas.getBoundingClientRect().width).toBe(CANVAS_WIDTH),
    );
    await vi.waitFor(() =>
      expect(
        inside(
          canvas.getBoundingClientRect(),
          assets.element().getBoundingClientRect(),
        ),
      ).toBe(true),
    );
    const title = assets.getByRole('heading', { name: 'UI 에셋' }).element();
    expect(
      inside(canvas.getBoundingClientRect(), title.getBoundingClientRect()),
    ).toBe(true);
    const titleBox = title.getBoundingClientRect();
    const hit = document.elementFromPoint(titleBox.left, titleBox.top);
    expect(hit !== null && assets.element().contains(hit)).toBe(true);
  });
});

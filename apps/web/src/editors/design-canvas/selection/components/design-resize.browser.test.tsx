import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import {
  ARROW,
  MEMO,
  openSelection,
  pointerAt,
  RECT_A,
  RECT_B,
  TOLERANCE,
  viewOf,
} from '@/editors/design-canvas/selection/components/selection-fixture';
import {
  centerOf,
  dragBetween,
  flowNode,
  waitForNode,
  zoomOf,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { UNDO_KEYS } from '@/shared/testing/keys';

const VIEWPORT = { width: 1400, height: 1000 };
const GROW = { x: 40, y: 20 };

const near = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected)).toBeLessThan(TOLERANCE);

function handle(scope: Locator, name: string): Element {
  const element = scope
    .element()
    .querySelector(`[data-resize-handle="${name}"]`);
  if (!element) {
    throw new Error(`손잡이 ${name}가 없다`);
  }
  return element;
}

/** 노드를 누르고(Shift면 더하기) 화면이 자리 잡을 때까지 기다린다 */
async function pick(scope: Locator, id: string, shift = false) {
  await page
    .elementLocator(flowNode(scope.element(), id))
    .click(shift ? { modifiers: ['Shift'] } : {});
  await waitForNode(scope.element(), id);
}

/** 손잡이를 실제 포인터로 끈다 */
async function dragHandle(
  scope: Locator,
  name: string,
  by: { x: number; y: number },
) {
  const from = centerOf(handle(scope, name));
  await dragBetween(scope, from, { x: from.x + by.x, y: from.y + by.y });
}

describe('디자인 캔버스 크기 (W06-05 · CV-13)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('모서리를 끌면 그만큼, 아래에 크기를 보이고, ⌘Z 한 번에 돌아온다. Shift는 비율을 지킨다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, seeded.a);
    await expect
      .element(scope.getByTestId('selection-size'))
      .toHaveTextContent('100 × 60');
    const zoom = zoomOf(scope.element());
    await dragHandle(scope, 'se', GROW);
    await vi.waitFor(() => {
      near(viewOf(doc, seeded.a).width, RECT_A.width + GROW.x / zoom);
      near(viewOf(doc, seeded.a).height, RECT_A.height + GROW.y / zoom);
    });
    expect(viewOf(doc, seeded.a)).toMatchObject({ x: RECT_A.x, y: RECT_A.y });
    await expect
      .element(scope.getByTestId('selection-size'))
      .toHaveTextContent(
        `${Math.round(viewOf(doc, seeded.a).width)} × ${Math.round(viewOf(doc, seeded.a).height)}`,
      );
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.a)).toMatchObject({
        width: RECT_A.width,
        height: RECT_A.height,
      }),
    );

    await userEvent.keyboard('{Shift>}');
    await dragHandle(scope, 'se', { x: GROW.x, y: 0 });
    await userEvent.keyboard('{/Shift}');
    await vi.waitFor(() =>
      near(viewOf(doc, seeded.a).width, RECT_A.width + GROW.x / zoom),
    );
    const { width, height } = viewOf(doc, seeded.a);
    near(height / width, RECT_A.height / RECT_A.width);
  });

  it('변 손잡이는 한 방향만, Option/Alt는 가운데를 고정한다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, seeded.a);
    const zoom = zoomOf(scope.element());
    await dragHandle(scope, 'e', GROW);
    await vi.waitFor(() =>
      near(viewOf(doc, seeded.a).width, RECT_A.width + GROW.x / zoom),
    );
    expect(viewOf(doc, seeded.a).height).toBe(RECT_A.height);

    const before = viewOf(doc, seeded.a);
    await userEvent.keyboard('{Alt>}');
    await dragHandle(scope, 'e', { x: GROW.x, y: 0 });
    await userEvent.keyboard('{/Alt}');
    await vi.waitFor(() =>
      near(viewOf(doc, seeded.a).width, before.width + (2 * GROW.x) / zoom),
    );
    near(viewOf(doc, seeded.a).x, before.x - GROW.x / zoom);
  });

  it('여러 개를 고르면 묶음 전체를 같은 비율로 바꾼다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, seeded.a);
    await pick(scope, seeded.b, true);
    const zoom = zoomOf(scope.element());
    const span = RECT_B.x + RECT_B.width - RECT_A.x;
    await dragHandle(scope, 'e', { x: span * zoom, y: 0 });
    await vi.waitFor(() => near(viewOf(doc, seeded.a).width, RECT_A.width * 2));
    near(viewOf(doc, seeded.b).width, RECT_B.width * 2);
    near(viewOf(doc, seeded.b).x, RECT_A.x + (RECT_B.x - RECT_A.x) * 2);
    expect(viewOf(doc, seeded.a).x).toBe(RECT_A.x);
  });

  it('직선 · 화살표 하나를 고르면 두 끝점을 끌 수 있다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, seeded.arrow);
    expect(scope.element().querySelector('[data-resize-handle]')).toBeNull();
    const end = scope.element().querySelector('[data-line-end="1"]')!;
    const zoom = zoomOf(scope.element());
    const from = centerOf(end);
    await dragBetween(scope, from, { x: from.x, y: from.y + GROW.y * 2 });
    await vi.waitFor(() =>
      near(
        viewOf(doc, seeded.arrow).height,
        ARROW.height + (GROW.y * 2) / zoom,
      ),
    );
    const arrow = viewOf(doc, seeded.arrow);
    expect(arrow.points?.[0]).toEqual({ x: 0, y: 0 });
    near(arrow.points?.[1]?.x ?? 0, ARROW.width);
    expect(arrow.width).toBeCloseTo(ARROW.width, 0);
  });
});

describe('디자인 캔버스 끌기 동시 편집 (W06-05)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('두 provider: 끄는 동안 팀원 화면은 그대로, 놓으면 같아진다', async () => {
    const { docs, seeded, screen } = await openSelection(['a', 'b']);
    const a = screen.getByTestId('a');
    const node = flowNode(a.element(), seeded.memo);
    const from = centerOf(node);
    const to = { x: from.x + GROW.x, y: from.y + GROW.y };
    const before = node.getBoundingClientRect().left;
    pointerAt('pointerdown', from);
    pointerAt('pointermove', to);
    await expect
      .poll(
        () => flowNode(a.element(), seeded.memo).getBoundingClientRect().left,
      )
      .toBeGreaterThan(before);
    expect(viewOf(docs[0]!, seeded.memo).x).toBe(MEMO.x);
    expect(viewOf(docs[1]!, seeded.memo).x).toBe(MEMO.x);
    pointerAt('pointerup', to);
    await vi.waitFor(() => {
      expect(viewOf(docs[0]!, seeded.memo).x).toBeGreaterThan(MEMO.x);
      expect(viewOf(docs[1]!, seeded.memo)).toEqual(
        viewOf(docs[0]!, seeded.memo),
      );
    });
  });
});

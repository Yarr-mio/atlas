import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  expectSelected,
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
  pointIn,
  waitForNode,
  zoomOf,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { UNDO_KEYS } from '@/shared/testing/keys';

const VIEWPORT = { width: 1400, height: 1000 };
const MOVE = { x: 60, y: 40 };
const GAP = 30;

const near = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected)).toBeLessThan(TOLERANCE);

describe('디자인 캔버스 고르기 (W06-05 · CV-10 · 11)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('누르면 하나, Shift+누르기는 더하고 빼고, ⌘/Ctrl+A는 같은 단계 전체, Esc는 해제', async () => {
    const { seeded, scope } = await openSelection();
    const node = (id: string) =>
      page.elementLocator(flowNode(scope.element(), id));

    await node(seeded.a).click();
    await expectSelected(scope, ['A']);
    await waitForNode(scope.element(), seeded.frame);
    await node(seeded.b).click({ modifiers: ['Shift'] });
    await expectSelected(scope, ['A', 'B']);
    await node(seeded.a).click({ modifiers: ['Shift'] });
    await expectSelected(scope, ['B']);

    await userEvent.keyboard('{Control>}a{/Control}');
    await expectSelected(scope, ['A', 'B']);
    await userEvent.keyboard('{Escape}');
    await expectSelected(scope, []);
    await userEvent.keyboard('{Control>}a{/Control}');
    await expectSelected(scope, ['공고 목록', 'M', 'L']);
  });

  it('빈 곳을 끌면 닿을 노드를 미리 강조하고, 놓으면 고른다. Shift 범위는 더하고 뺀다', async () => {
    const { seeded, scope } = await openSelection();
    const memo = flowNode(scope.element(), seeded.memo).getBoundingClientRect();
    const arrow = flowNode(
      scope.element(),
      seeded.arrow,
    ).getBoundingClientRect();
    const from = { x: memo.left - GAP, y: memo.top - GAP };
    const to = { x: arrow.right + GAP, y: arrow.bottom + GAP };

    pointerAt('pointerdown', from);
    pointerAt('pointermove', to);
    await expect
      .poll(
        () =>
          scope.element().querySelectorAll('[data-testid="marquee-pick"]')
            .length,
      )
      .toBe(2);
    await expect.element(scope.getByTestId('marquee')).toBeVisible();
    pointerAt('pointerup', to);
    await expectSelected(scope, ['M', 'L']);

    await userEvent.keyboard('{Escape}');
    await dragBetween(scope, from, to);
    await expectSelected(scope, ['M', 'L']);

    const frame = flowNode(scope.element(), seeded.frame);
    const a = flowNode(scope.element(), seeded.a).getBoundingClientRect();
    const b = flowNode(scope.element(), seeded.b).getBoundingClientRect();
    await userEvent.keyboard('{Shift>}');
    await dragBetween(scope, pointIn(frame, 0.05, 0.03), {
      x: b.right + 2,
      y: b.bottom + 2,
    });
    await userEvent.keyboard('{/Shift}');
    await expectSelected(scope, ['M', 'L', 'A', 'B']);

    await userEvent.keyboard('{Shift>}');
    await dragBetween(
      scope,
      { x: a.left - 4, y: a.bottom + 4 },
      { x: a.left + 4, y: a.bottom - 4 },
    );
    await userEvent.keyboard('{/Shift}');
    await expectSelected(scope, ['M', 'L', 'B']);
  });
});

describe('디자인 캔버스 끌기 취소(리뷰 #2)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('끄는 중 포인터가 취소(pointercancel)되면 범위 · 옮기기가 풀리고 문서는 그대로다', async () => {
    const { doc, seeded, scope } = await openSelection();
    const memo = flowNode(scope.element(), seeded.memo).getBoundingClientRect();
    const from = { x: memo.left - GAP, y: memo.top - GAP };
    const to = { x: memo.right + GAP, y: memo.bottom + GAP };
    pointerAt('pointerdown', from);
    pointerAt('pointermove', to);
    await expect.element(scope.getByTestId('marquee')).toBeVisible();
    pointerAt('pointercancel', to);
    await expect.element(scope.getByTestId('marquee')).not.toBeInTheDocument();
    pointerAt('pointerup', to);
    await expectSelected(scope, []);

    const a = centerOf(flowNode(scope.element(), seeded.a));
    const moved = { x: a.x + MOVE.x, y: a.y + MOVE.y };
    pointerAt('pointerdown', a);
    pointerAt('pointermove', moved);
    pointerAt('pointercancel', moved);
    pointerAt('pointermove', { x: moved.x + MOVE.x, y: moved.y });
    pointerAt('pointerup', moved);
    expect(viewOf(doc, seeded.a)).toMatchObject({ x: RECT_A.x, y: RECT_A.y });
  });
});

describe('디자인 캔버스 옮기기 (W06-05 · CV-12)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('고른 여러 개를 함께 옮기고, 놓기 전에는 문서가 그대로, ⌘Z 한 번에 돌아온다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await page.elementLocator(flowNode(scope.element(), seeded.a)).click();
    await waitForNode(scope.element(), seeded.frame);
    await page
      .elementLocator(flowNode(scope.element(), seeded.b))
      .click({ modifiers: ['Shift'] });
    await waitForNode(scope.element(), seeded.frame);

    const a = centerOf(flowNode(scope.element(), seeded.a));
    const to = { x: a.x + MOVE.x, y: a.y + MOVE.y };
    pointerAt('pointerdown', a);
    pointerAt('pointermove', to);
    expect(viewOf(doc, seeded.a)).toMatchObject({ x: RECT_A.x, y: RECT_A.y });
    pointerAt('pointerup', to);

    const zoom = zoomOf(scope.element());
    await vi.waitFor(() => {
      near(viewOf(doc, seeded.a).x, RECT_A.x + MOVE.x / zoom);
      near(viewOf(doc, seeded.b).x, RECT_B.x + MOVE.x / zoom);
      near(viewOf(doc, seeded.b).y, RECT_B.y + MOVE.y / zoom);
    });
    expect(viewOf(doc, seeded.a).parent).toBe(seeded.frame);
    await expectSelected(scope, ['A', 'B']);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => {
      expect(viewOf(doc, seeded.a)).toMatchObject({ x: RECT_A.x, y: RECT_A.y });
      expect(viewOf(doc, seeded.b)).toMatchObject({ x: RECT_B.x, y: RECT_B.y });
    });
  });

  it('실제 포인터: Shift로 끌면 한 축만 옮긴다', async () => {
    const { doc, seeded, scope } = await openSelection();
    const memo = flowNode(scope.element(), seeded.memo);
    await page.elementLocator(memo).click();
    await waitForNode(scope.element(), seeded.memo);
    const from = centerOf(flowNode(scope.element(), seeded.memo));
    await userEvent.keyboard('{Shift>}');
    await dragBetween(scope, from, {
      x: from.x + MOVE.x,
      y: from.y + MOVE.y / 2,
    });
    await userEvent.keyboard('{/Shift}');
    const zoom = zoomOf(scope.element());
    await vi.waitFor(() =>
      near(viewOf(doc, seeded.memo).x, MEMO.x + MOVE.x / zoom),
    );
    expect(viewOf(doc, seeded.memo).y).toBe(MEMO.y);
  });

  it('실제 포인터: 프레임 안 요소를 프레임 밖에 놓으면 최상위가 된다(놓은 곳의 프레임이 부모)', async () => {
    const { doc, seeded, scope } = await openSelection();
    await page.elementLocator(flowNode(scope.element(), seeded.a)).click();
    await waitForNode(scope.element(), seeded.a);
    const start = centerOf(flowNode(scope.element(), seeded.a));
    const frame = flowNode(
      scope.element(),
      seeded.frame,
    ).getBoundingClientRect();
    await dragBetween(scope, start, { x: frame.right + 2 * GAP, y: start.y });
    await vi.waitFor(() => expect(viewOf(doc, seeded.a).parent).toBeNull());
  });

  it('방향키는 1px, Shift+방향키는 10px씩, 누를 때마다 ⌘Z 한 번', async () => {
    const { doc, seeded, scope } = await openSelection();
    await page.elementLocator(flowNode(scope.element(), seeded.memo)).click();
    await userEvent.keyboard(
      '{ArrowRight}{ArrowRight}{Shift>}{ArrowDown}{/Shift}',
    );
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.memo)).toMatchObject({
        x: MEMO.x + 2,
        y: MEMO.y + 10,
      }),
    );
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.memo)).toMatchObject({
        x: MEMO.x + 2,
        y: MEMO.y,
      }),
    );
  });
});

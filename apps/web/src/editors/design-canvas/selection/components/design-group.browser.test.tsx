import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import {
  expectPicked,
  GROUP,
  guideCount,
  openGroup,
  SHAPE,
} from '@/editors/design-canvas/selection/components/group-fixture';
import {
  pointerAt,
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
/** 붙는 거리(화면 6px) 안의 어긋남(캔버스 px) */
const NEAR = 3;

const node = (scope: Locator, id: string) =>
  page.elementLocator(flowNode(scope.element(), id));

describe('디자인 캔버스 그룹 안 고르기 (W06-06 · CV-11)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('누르기는 그룹, ⌘/Ctrl+누르기는 가장 안쪽, 그 뒤 같은 그룹 안 누르기는 그 요소', async () => {
    const { seeded, scope } = await openGroup();
    await node(scope, seeded.r1).click();
    await expectPicked(scope, ['G']);
    await waitForNode(scope.element(), seeded.frame);
    await node(scope, seeded.r2).click();
    await expectPicked(scope, ['G']);

    await node(scope, seeded.r1).click({ modifiers: ['ControlOrMeta'] });
    await expectPicked(scope, ['R1']);
    await waitForNode(scope.element(), seeded.frame);
    await node(scope, seeded.r2).click();
    await expectPicked(scope, ['R2']);
  });

  it('더블클릭 · Enter는 한 단계 안쪽, Shift+Enter는 부모', async () => {
    const { seeded, scope } = await openGroup();
    await node(scope, seeded.r1).click();
    await expectPicked(scope, ['G']);
    await waitForNode(scope.element(), seeded.frame);
    await node(scope, seeded.r1).dblClick();
    await expectPicked(scope, ['R1']);

    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await expectPicked(scope, ['G']);
    await userEvent.keyboard('{Enter}');
    await expectPicked(scope, ['R1', 'R2']);
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await expectPicked(scope, ['G']);
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await expectPicked(scope, ['화면']);
  });
});

describe('디자인 캔버스 정렬 가이드 · 자동 맞춤 (W06-06 · CV-12)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('끌어서 다른 레이어 가장자리에 가까이 가면 가이드가 보이고 붙는다. Ctrl을 누르는 동안은 붙지 않는다', async () => {
    const { doc, seeded, scope } = await openGroup();
    await node(scope, seeded.shape).click();
    await waitForNode(scope.element(), seeded.shape);
    const zoom = zoomOf(scope.element());
    const from = centerOf(flowNode(scope.element(), seeded.shape));
    const shift = (SHAPE.x - GROUP.x - NEAR) * zoom;
    const to = { x: from.x - shift, y: from.y };

    pointerAt('pointerdown', from);
    pointerAt('pointermove', to);
    await expect.poll(() => guideCount(scope)).toBeGreaterThan(0);
    pointerAt('pointerup', to);
    await vi.waitFor(() => expect(viewOf(doc, seeded.shape).x).toBe(GROUP.x));
    expect(guideCount(scope)).toBe(0);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(viewOf(doc, seeded.shape).x).toBe(SHAPE.x));
    await waitForNode(scope.element(), seeded.shape);
    const again = centerOf(flowNode(scope.element(), seeded.shape));
    await userEvent.keyboard('{Control>}');
    await dragBetween(scope, again, { x: again.x - shift, y: again.y });
    await userEvent.keyboard('{/Control}');
    await vi.waitFor(() =>
      expect(
        Math.abs(viewOf(doc, seeded.shape).x - (GROUP.x + NEAR)),
      ).toBeLessThan(1),
    );
  });

  it('실제 포인터: 끌어 붙고, 크기 손잡이도 같은 가이드에 붙는다', async () => {
    const { doc, seeded, scope } = await openGroup();
    await node(scope, seeded.shape).click();
    await waitForNode(scope.element(), seeded.shape);
    const zoom = zoomOf(scope.element());
    const from = centerOf(flowNode(scope.element(), seeded.shape));
    await dragBetween(scope, from, {
      x: from.x - (SHAPE.x - GROUP.x - NEAR) * zoom,
      y: from.y,
    });
    await vi.waitFor(() => expect(viewOf(doc, seeded.shape).x).toBe(GROUP.x));

    await waitForNode(scope.element(), seeded.shape);
    const handle = scope.element().querySelector('[data-resize-handle="e"]')!;
    const grip = centerOf(handle);
    const groupRight = GROUP.x + GROUP.width;
    const widen = (groupRight - (GROUP.x + SHAPE.width) - NEAR) * zoom;
    await dragBetween(scope, grip, { x: grip.x + widen, y: grip.y });
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.shape).width).toBe(groupRight - GROUP.x),
    );
  });
});

import {
  addScreenNode,
  selectScreenNodes,
  updateScreenNode,
} from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { isMacPlatform } from '@/editors/design-canvas/commands/lib/command-keys';
import {
  MEMO,
  openSelection,
  near,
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
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { nextUndoStep } from '@/shared/testing/undo-step';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1400, height: 1000 };
const ALT_MOVE = { x: 120, y: 0 };
/** 가이드 거리 안으로 비켜 끈다(화면 px): 화살표 L 왼쪽 변(x 500)에 붙어야 한다 */
const SNAP_NUDGE = 3;
const SNAP_DROP = 300;
const EMPTY_SPOT = { fx: 0.9, fy: 0.9 };
const TARGET_FRAME = '도착 화면';
const TEAMMATE_NAME = '팀원 이름';

const rowOf = (scope: Locator, name: string) =>
  scope.getByRole('tree').getByRole('treeitem', { name, exact: true });
const named = (doc: Y.Doc, name: string) =>
  selectScreenNodes(doc).filter((node) => node.name === name);
const menuItem = (name: string) =>
  page
    .getByRole('menu', { name: '편집 메뉴' })
    .getByRole('menuitem', { name: new RegExp(`^${name}`) });
/** 화면 점 → 지금 보기의 캔버스 점(React Flow 화면 변환을 거꾸로) */
function canvasPointOf(scope: Locator, client: { x: number; y: number }) {
  const flow = scope.element().querySelector('.react-flow')!;
  const viewport = scope
    .element()
    .querySelector<HTMLElement>('.react-flow__viewport')!;
  const { e, f } = new DOMMatrix(viewport.style.transform);
  const zoom = zoomOf(scope.element());
  const box = flow.getBoundingClientRect();
  return {
    x: (client.x - box.left - e) / zoom,
    y: (client.y - box.top - f) / zoom,
  };
}

function seedTarget(doc: Y.Doc) {
  return addScreenNode(doc, {
    type: ScreenNodeType.enum.frame,
    parent: null,
    rect: { x: 0, y: 0, width: 390, height: 600 },
    name: TARGET_FRAME,
  });
}

describe('디자인 캔버스 편집 명령 (W06-07 · CV-20 · 21 · 22)', () => {
  useViewport(VIEWPORT);

  it('⌘G로 묶고 ⌘Z로 풀고, ⌘C · ⌘V로 다른 문서에 붙여도 그룹 · 하위 레이어가 그대로다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await rowOf(scope, 'A').click();
    await rowOf(scope, 'B').click({ modifiers: ['Shift'] });
    await userEvent.keyboard('{Control>}g{/Control}');
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.a).parent).not.toBe(seeded.frame),
    );
    const group = viewOf(doc, seeded.a).parent!;
    expect(viewOf(doc, group)).toMatchObject({
      type: ScreenNodeType.enum.group,
      parent: seeded.frame,
    });
    expect(viewOf(doc, seeded.b).parent).toBe(group);
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.a).parent).toBe(seeded.frame),
    );

    await rowOf(scope, 'A').click();
    await rowOf(scope, 'B').click({ modifiers: ['Shift'] });
    await userEvent.keyboard('{Control>}g{/Control}');
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.a).parent).not.toBe(seeded.frame),
    );
    await userEvent.keyboard('{Control>}c{/Control}');

    const other = await renderCollabDesignCanvas(seedTarget, ['b']);
    const target = other.screen.getByTestId('b');
    await rowOf(target, TARGET_FRAME).click();
    await userEvent.keyboard('{Control>}v{/Control}');
    const otherDoc = other.docs[0]!;
    await vi.waitFor(() => expect(named(otherDoc, 'A')).toHaveLength(1));
    const [a] = named(otherDoc, 'A');
    const [b] = named(otherDoc, 'B');
    const pastedGroup = viewOf(otherDoc, a!.parent!);
    expect(pastedGroup).toMatchObject({
      type: ScreenNodeType.enum.group,
      parent: other.seeded,
    });
    expect(b).toMatchObject({ parent: pastedGroup.id, type: 'ellipse' });
    expect(named(doc, 'A')).toHaveLength(1);
  });

  it('⌘⇧G로 묶음을 풀고, ⌘⌥G로 프레임으로 묶는다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await rowOf(scope, 'M').click();
    await rowOf(scope, 'L').click({ modifiers: ['Shift'] });
    await userEvent.keyboard('{Control>}{Alt>}g{/Alt}{/Control}');
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.memo).parent).not.toBeNull(),
    );
    const frame = viewOf(doc, viewOf(doc, seeded.memo).parent!);
    expect(frame).toMatchObject({
      type: ScreenNodeType.enum.frame,
      parent: null,
    });
    expect(viewOf(doc, seeded.arrow).parent).toBe(frame.id);

    await userEvent.keyboard('{Control>}{Shift>}g{/Shift}{/Control}');
    await vi.waitFor(() => expect(viewOf(doc, seeded.memo).parent).toBeNull());
    expect(selectScreenNodes(doc).some((node) => node.id === frame.id)).toBe(
      false,
    );
    expect(viewOf(doc, seeded.memo)).toMatchObject({ x: MEMO.x, y: MEMO.y });
  });

  it('우클릭 메뉴는 단축키를 함께 보이고, 복제 · 삭제 · ⌘Z · 빈 곳 여기에 붙여넣기 · 전체 선택을 한다', async () => {
    const { doc, seeded, scope } = await openSelection();
    const memo = page.elementLocator(flowNode(scope.element(), seeded.memo));
    await memo.click({ button: 'right' });
    await expect
      .element(page.getByRole('menu', { name: '편집 메뉴' }))
      .toBeVisible();
    const mod = isMacPlatform() ? '⌘D' : 'Ctrl+D';
    await vi.waitFor(() =>
      expect(menuItem('복제').element().textContent).toContain(mod),
    );
    await menuItem('복제').click();
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(2));
    const copy = named(doc, 'M').find((node) => node.id !== seeded.memo)!;
    expect(copy).toMatchObject({ x: MEMO.x + 16, y: MEMO.y + 16 });
    await expect
      .element(rowOf(scope, 'M').nth(1))
      .toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Delete}');
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(1));
    await rowOf(scope, 'M').click();
    await userEvent.keyboard('{Control>}x{/Control}');
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(0));

    await waitForNode(scope.element(), seeded.arrow);
    const canvas = scope.element().querySelector('.react-flow__pane')!;
    const spot = pointIn(canvas, EMPTY_SPOT.fx, EMPTY_SPOT.fy);
    const here = canvasPointOf(scope, spot);
    await page.elementLocator(canvas).click({
      button: 'right',
      position: {
        x: spot.x - canvas.getBoundingClientRect().left,
        y: spot.y - canvas.getBoundingClientRect().top,
      },
    });
    await expect.element(menuItem('전체 선택')).toBeVisible();
    await menuItem('여기에 붙여넣기').click();
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(1));
    const pasted = named(doc, 'M')[0]!;
    near(pasted.x, here.x);
    near(pasted.y, here.y);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(0));
    await page.elementLocator(canvas).click({ button: 'right' });
    await menuItem('전체 선택').click();
    await expect
      .element(rowOf(scope, '공고 목록'))
      .toHaveAttribute('aria-selected', 'true');
  });

  it('Option/Alt를 누른 채 끌면 원본은 두고 놓은 곳에 복제한다. ⌘Z 한 번에 사라진다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await rowOf(scope, 'M').click();
    await waitForNode(scope.element(), seeded.memo);
    const from = centerOf(flowNode(scope.element(), seeded.memo));
    const zoom = zoomOf(scope.element());
    await userEvent.keyboard('{Alt>}');
    await dragBetween(scope, from, {
      x: from.x + ALT_MOVE.x,
      y: from.y + ALT_MOVE.y,
    });
    await userEvent.keyboard('{/Alt}');
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(2));
    expect(viewOf(doc, seeded.memo)).toMatchObject({ x: MEMO.x, y: MEMO.y });
    const copy = named(doc, 'M').find((node) => node.id !== seeded.memo)!;
    near(copy.x, MEMO.x + ALT_MOVE.x / zoom);
    near(copy.y, MEMO.y);
    await expect
      .element(rowOf(scope, 'M').nth(1))
      .toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(1));
    expect(viewOf(doc, seeded.memo)).toMatchObject({ x: MEMO.x, y: MEMO.y });
  });

  it('Option/Alt 복제 끌기도 정렬 가이드에 붙는다(W06-06)', async () => {
    const { doc, seeded, scope } = await openSelection();
    await rowOf(scope, 'M').click();
    await waitForNode(scope.element(), seeded.memo);
    const from = centerOf(flowNode(scope.element(), seeded.memo));
    await userEvent.keyboard('{Alt>}');
    await dragBetween(scope, from, {
      x: from.x + SNAP_NUDGE,
      y: from.y + SNAP_DROP,
    });
    await userEvent.keyboard('{/Alt}');
    await vi.waitFor(() => expect(named(doc, 'M')).toHaveLength(2));
    const copy = named(doc, 'M').find((node) => node.id !== seeded.memo)!;
    expect(copy.x).toBe(viewOf(doc, seeded.arrow).x);
    expect(viewOf(doc, seeded.memo)).toMatchObject({ x: MEMO.x, y: MEMO.y });
  });

  it('팀원이 이름을 고친 내 프레임을 지운 뒤 ⌘Z로 고친 이름째 되살린다(C-10)', async () => {
    const { screen, docs } = await renderCollabDesignCanvas(seedTarget, [
      'a',
      'b',
    ]);
    const [, theirs] = docs as [Y.Doc, Y.Doc];
    const scope = screen.getByTestId('a');
    await rowOf(scope, TARGET_FRAME).click();
    await userEvent.keyboard('{Control>}d{/Control}');
    await expect.poll(() => named(theirs, TARGET_FRAME)).toHaveLength(2);
    const [, copy] = named(theirs, TARGET_FRAME);
    updateScreenNode(theirs, copy!.id, { name: TEAMMATE_NAME });
    const row = rowOf(scope, TEAMMATE_NAME);
    await row.click();
    await nextUndoStep();
    await userEvent.keyboard('{Delete}');
    await expect.element(row).not.toBeInTheDocument();

    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(row).toBeVisible();
    await expect.poll(() => named(theirs, TEAMMATE_NAME)).toHaveLength(1);
  });
});

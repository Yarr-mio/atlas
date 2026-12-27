import { selectScreenNodes } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { isMacPlatform } from '@/editors/design-canvas/commands/lib/command-keys';
import { ROW_GAP } from '@/editors/design-canvas/commands/lib/arrange';
import {
  MEMO,
  openSelection,
  RECT_A,
  RECT_B,
  viewOf,
} from '@/editors/design-canvas/selection/components/selection-fixture';
import {
  composeWithEnter,
  endComposing,
} from '@/shared/testing/composing-enter';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1400, height: 1000 };
const FULL = '100%';

const rowOf = (scope: Locator, name: string) =>
  scope.getByRole('tree').getByRole('treeitem', { name, exact: true });

async function pick(scope: Locator, names: readonly string[]) {
  const [first, ...rest] = names;
  await rowOf(scope, first!).click();
  for (const name of rest) {
    await rowOf(scope, name).click({ modifiers: ['Shift'] });
  }
}

const childOrder = (doc: Y.Doc, parent: string) =>
  selectScreenNodes(doc)
    .filter((node) => node.parent === parent)
    .map((node) => node.name);

const zoomText = (scope: Locator) =>
  scope.getByRole('status', { name: '확대 비율' }).element().textContent;

describe('디자인 캔버스 배치 · 이름 · 단축키 표 (W06-07 · CV-23~28)', () => {
  useViewport(VIEWPORT);

  it('Alt+A · H 정렬, Alt+Shift+H 간격 균등(3개), Shift+A 가로 자동 배치, 각각 ⌘Z 한 번', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, ['A', 'B']);
    await userEvent.keyboard('{Alt>}a{/Alt}');
    await vi.waitFor(() => expect(viewOf(doc, seeded.b).x).toBe(RECT_A.x));
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(viewOf(doc, seeded.b).x).toBe(RECT_B.x));
    await userEvent.keyboard('{Alt>}h{/Alt}');
    const center = (RECT_A.x + RECT_B.x + RECT_B.width) / 2 - RECT_A.width / 2;
    await vi.waitFor(() => expect(viewOf(doc, seeded.a).x).toBe(center));
    expect(viewOf(doc, seeded.b).x).toBe(center);
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(viewOf(doc, seeded.a).x).toBe(RECT_A.x));

    await userEvent.keyboard('{Alt>}{Shift>}h{/Shift}{/Alt}');
    expect(viewOf(doc, seeded.b).x).toBe(RECT_B.x);
    await pick(scope, ['A', 'B', 'M']);
    await userEvent.keyboard('{Alt>}{Shift>}h{/Shift}{/Alt}');
    const span = MEMO.x + MEMO.width - RECT_A.x;
    const gap = (span - RECT_A.width - RECT_B.width - MEMO.width) / 2;
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.b).x).toBe(RECT_A.x + RECT_A.width + gap),
    );
    await userEvent.keyboard('{Shift>}a{/Shift}');
    const second = RECT_A.x + RECT_A.width + ROW_GAP;
    await vi.waitFor(() => expect(viewOf(doc, seeded.b).x).toBe(second));
    expect(viewOf(doc, seeded.memo)).toMatchObject({
      x: second + RECT_B.width + ROW_GAP,
      y: RECT_A.y,
    });
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.b).x).toBe(RECT_A.x + RECT_A.width + gap),
    );
  });

  it('] 맨 앞 · [ 맨 뒤 · ⌘] 앞으로 · ⌘[ 뒤로', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, ['A']);
    await userEvent.keyboard('{BracketRight}');
    await vi.waitFor(() =>
      expect(childOrder(doc, seeded.frame)).toEqual(['B', 'A']),
    );
    await userEvent.keyboard('{BracketLeft}');
    await vi.waitFor(() =>
      expect(childOrder(doc, seeded.frame)).toEqual(['A', 'B']),
    );
    await userEvent.keyboard('{Control>}{BracketRight}{/Control}');
    await vi.waitFor(() =>
      expect(childOrder(doc, seeded.frame)).toEqual(['B', 'A']),
    );
    await userEvent.keyboard('{Control>}{BracketLeft}{/Control}');
    await vi.waitFor(() =>
      expect(childOrder(doc, seeded.frame)).toEqual(['A', 'B']),
    );
  });

  it('F2 · ⌘R로 레이어 행에서 이름을 바로 고치고, 입력칸 안 키는 단축키로 먹지 않는다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, ['M']);
    await userEvent.keyboard('{F2}');
    const input = scope.getByRole('textbox', { name: '레이어 이름' });
    await expect.element(input).toHaveValue('M');
    await userEvent.keyboard('{Backspace}메모 d{Enter}');
    await vi.waitFor(() =>
      expect(viewOf(doc, seeded.memo).name).toBe('메모 d'),
    );
    expect(selectScreenNodes(doc)).toHaveLength(5);
    await expect.element(input).not.toBeInTheDocument();

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(viewOf(doc, seeded.memo).name).toBe('M'));
    await pick(scope, ['M']);
    await userEvent.keyboard('{Control>}r{/Control}');
    await expect.element(input).toBeVisible();
    await userEvent.keyboard('취소{Escape}');
    await expect.element(input).not.toBeInTheDocument();
    expect(viewOf(doc, seeded.memo).name).toBe('M');
  });

  it('레이어 이름은 한글 조합 중 Enter로 확정되지 않고, 조합이 끝난 뒤 Enter로 확정된다', async () => {
    const { doc, seeded, scope } = await openSelection();
    await pick(scope, ['M']);
    await userEvent.keyboard('{F2}');
    const input = scope.getByRole('textbox', { name: '레이어 이름' });
    await expect.element(input).toHaveFocus();

    await composeWithEnter('메모');
    await expect.element(input).toHaveFocus();
    expect(viewOf(doc, seeded.memo).name).toBe('M');
    await endComposing('메모');
    await userEvent.keyboard('{Enter}');
    await expect.element(input).not.toBeInTheDocument();
    expect(viewOf(doc, seeded.memo).name).toBe('메모');
  });

  it('? · 오른쪽 위 단추로 운영체제에 맞는 단축키 표를 연다', async () => {
    const { scope } = await openSelection();
    await pick(scope, ['M']);
    await userEvent.keyboard('{Shift>}{Slash}{/Shift}');
    const dialog = page.getByRole('dialog', { name: '단축키' });
    await expect.element(dialog).toBeVisible();
    const groupKey = isMacPlatform() ? '⌘G' : 'Ctrl+G';
    await vi.waitFor(() =>
      expect(dialog.element().textContent).toContain(
        `그룹으로 묶기${groupKey}`,
      ),
    );
    await expect
      .element(dialog.getByRole('region', { name: '마우스' }))
      .toBeVisible();
    await dialog.getByRole('button', { name: '닫기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();

    await scope.getByRole('button', { name: '단축키 표' }).click();
    await expect.element(dialog).toBeVisible();
  });

  it('Shift+0 100% · − 축소 · + 확대 · Shift+2 선택 영역 · Shift+1 전체', async () => {
    const { scope } = await openSelection();
    await pick(scope, ['M']);
    await userEvent.keyboard('{Shift>}{Digit0}{/Shift}');
    await vi.waitFor(() => expect(zoomText(scope)).toBe(FULL));
    await userEvent.keyboard('{Minus}');
    await vi.waitFor(() => expect(zoomText(scope)).not.toBe(FULL));
    await userEvent.keyboard('{Equal}');
    await vi.waitFor(() => expect(zoomText(scope)).toBe(FULL));
    await userEvent.keyboard('{Shift>}{Digit2}{/Shift}');
    await vi.waitFor(() =>
      expect(parseInt(zoomText(scope))).toBeGreaterThan(100),
    );
    await userEvent.keyboard('{Shift>}{Digit1}{/Shift}');
    await vi.waitFor(() => expect(parseInt(zoomText(scope))).toBeLessThan(100));
  });
});

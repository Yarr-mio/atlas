import { screenAbsolutePosition, selectScreenNodes } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { ASSET_SEARCH_PLACEHOLDER } from '@/editors/design-canvas/assets/components/AssetPanel';
import { addNode } from '@/editors/design-canvas/testing/add-node';
import {
  flowNode,
  pointIn,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { HALF } from '@/shared/geometry';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 1000 };
const FRAME = { x: 0, y: 0, width: 390, height: 600 };
const TOAST = '저장 알림 (토스트)';
const DIALOG = '확인 대화상자';
/** 놓은 자리와 에셋 가운데의 허용 오차(캔버스 px, 소수 둘째 자리 반올림) */
const CENTER_TOLERANCE = 1;

const seedFrame = (doc: Y.Doc) =>
  addNode(doc, { type: 'frame', parent: null, rect: FRAME, name: '첫 화면' });

const groupNamed = (doc: Y.Doc, name: string) =>
  selectScreenNodes(doc).find(
    (node) => node.type === ScreenNodeType.enum.group && node.name === name,
  );

const childrenOf = (doc: Y.Doc, id: string) =>
  selectScreenNodes(doc).filter((node) => node.parent === id);

async function openPanel() {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(seedFrame, [
    'a',
  ]);
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded);
  const toggle = scope.getByRole('button', { name: 'UI 에셋' });
  await toggle.click();
  const panel = scope.getByRole('dialog', { name: 'UI 에셋' });
  await expect.element(panel).toBeVisible();
  return { doc: docs[0]!, frame: seeded, scope, panel, toggle };
}

const cardNames = (panel: Locator) =>
  panel
    .getByRole('list', { name: '에셋 목록' })
    .getByRole('button')
    .all()
    .map((card) => card.element().getAttribute('aria-label'));

describe('디자인 캔버스 UI 에셋 (CV-3 · CV+4 · AC-PE-38)', () => {
  useViewport(VIEWPORT);

  it('`UI 에셋`을 누르면 검색 · 카테고리 탭 · 미리보기 카드가 있는 패널이 열리고 닫힌다. 탭 · 검색으로 카드를 거른다', async () => {
    const { panel, toggle } = await openPanel();
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'true');
    const search = panel.getByRole('textbox', { name: '요소 검색' });
    await expect
      .element(search)
      .toHaveAttribute('placeholder', ASSET_SEARCH_PLACEHOLDER);
    expect(
      panel
        .getByRole('tab')
        .all()
        .map((tab) => tab.element().textContent),
    ).toEqual(['전체', '탐색', '입력', '선택', '콘텐츠', '피드백']);
    await expect
      .element(panel.getByRole('tab', { name: '전체' }))
      .toHaveAttribute('aria-selected', 'true');

    await panel.getByRole('tab', { name: '피드백' }).click();
    expect(cardNames(panel)).toEqual([TOAST, DIALOG, '배지']);
    await search.fill('저장 알림');
    expect(cardNames(panel)).toEqual([TOAST]);
    await panel.getByRole('tab', { name: '탐색' }).click();
    await expect.element(panel.getByText('찾는 요소가 없습니다')).toBeVisible();

    await panel.getByRole('button', { name: 'UI 에셋 닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('카드를 누르면 에셋이 그룹 아래 개별 레이어(도형 · 텍스트)로 풀려 들어가 골라지고, ⌘Z 한 번에 함께 사라진다', async () => {
    const { doc, scope, panel } = await openPanel();
    await panel.getByRole('textbox', { name: '요소 검색' }).fill('저장 알림');
    await panel.getByRole('button', { name: TOAST }).click();

    await vi.waitFor(() => expect(groupNamed(doc, TOAST)).toBeDefined());
    const group = groupNamed(doc, TOAST)!;
    const parts = childrenOf(doc, group.id);
    expect(parts.map((part) => [part.type, part.name])).toEqual([
      ['rectangle', '알림 배경'],
      ['text', '알림 글자'],
    ]);
    expect(parts[1]!.text).toBe('저장했습니다');
    expect(parts[0]!.design.fill).toMatch(/^#[0-9a-f]{6}$/);
    await vi.waitFor(() =>
      expect(flowNode(scope.element(), group.id).classList).toContain(
        'selected',
      ),
    );

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(groupNamed(doc, TOAST)).toBeUndefined());
    expect(
      selectScreenNodes(doc).filter((node) => node.parent === group.id),
    ).toEqual([]);
  });

  it('카드를 레이어 열에 끌어 놓으면 받지 않아 아무것도 들어가지 않는다 (W08-fix1 · 결정 3)', async () => {
    const { doc, scope, panel } = await openPanel();
    const card = panel.getByRole('button', { name: DIALOG }).element();
    const layers = scope
      .getByRole('complementary', { name: '레이어 열' })
      .element();
    const at = pointIn(layers, 0.5, 0.5);
    const data = new DataTransfer();
    card.dispatchEvent(
      new DragEvent('dragstart', { dataTransfer: data, bubbles: true }),
    );
    const dropAt = {
      dataTransfer: data,
      clientX: at.x,
      clientY: at.y,
      bubbles: true,
      cancelable: true,
    };
    const over = new DragEvent('dragover', dropAt);
    layers.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(false);
    const drop = new DragEvent('drop', dropAt);
    layers.dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(false);
    expect(groupNamed(doc, DIALOG)).toBeUndefined();
  });

  it('카드를 캔버스 프레임 위에 끌어 놓으면 놓은 자리가 가운데가 되게 그 프레임 안에 들어간다', async () => {
    const { doc, frame, scope, panel } = await openPanel();
    const card = panel.getByRole('button', { name: DIALOG }).element();
    const at = pointIn(flowNode(scope.element(), frame), 0.5, 0.5);
    const data = new DataTransfer();
    card.dispatchEvent(
      new DragEvent('dragstart', { dataTransfer: data, bubbles: true }),
    );
    const pane = scope.element().querySelector('.react-flow__pane')!;
    const dropAt = {
      dataTransfer: data,
      clientX: at.x,
      clientY: at.y,
      bubbles: true,
      cancelable: true,
    };
    const over = new DragEvent('dragover', dropAt);
    pane.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    pane.dispatchEvent(new DragEvent('drop', dropAt));

    await vi.waitFor(() => expect(groupNamed(doc, DIALOG)).toBeDefined());
    const group = groupNamed(doc, DIALOG)!;
    expect(group.parent).toBe(frame);
    const nodes = selectScreenNodes(doc);
    const corner = screenAbsolutePosition(nodes, group.id);
    const center = {
      x: corner.x + group.width / HALF,
      y: corner.y + group.height / HALF,
    };
    const frameCenter = {
      x: FRAME.x + FRAME.width / HALF,
      y: FRAME.y + FRAME.height / HALF,
    };
    expect(Math.abs(center.x - frameCenter.x)).toBeLessThan(CENTER_TOLERANCE);
    expect(Math.abs(center.y - frameCenter.y)).toBeLessThan(CENTER_TOLERANCE);
    expect(childrenOf(doc, group.id).length).toBeGreaterThan(1);
  });
});

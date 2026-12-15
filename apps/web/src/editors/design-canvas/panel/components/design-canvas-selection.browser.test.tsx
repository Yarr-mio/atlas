import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import {
  panelOf,
  seedPanelDoc,
} from '@/editors/design-canvas/testing/panel-fixture';

const VIEWPORT = { width: 1280, height: 900 };

describe('디자인 캔버스 선택 공유 (CV-34 · CV-30)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('레이어 열 · 캔버스 · 패널이 같은 선택을 본다: 행을 누르면 패널이 열리고, 여러 개 고르면 닫힌다', async () => {
    const { screen } = await renderCollabDesignCanvas(seedPanelDoc);
    const scope = screen.getByTestId('a');
    const tree = scope.getByRole('tree');
    await tree
      .getByRole('treeitem', { name: '저장 버튼', exact: true })
      .click();
    await expect
      .element(panelOf(scope).getByRole('heading', { name: '저장 버튼' }))
      .toBeVisible();

    await tree
      .getByRole('treeitem', { name: '검토 메모', exact: true })
      .click({ modifiers: ['Shift'] });
    await expect
      .poll(() => scope.getByRole('complementary').all().length)
      .toBe(1);

    await tree
      .getByRole('treeitem', { name: '검토 메모', exact: true })
      .click();
    await expect
      .element(panelOf(scope).getByRole('heading', { name: '검토 메모' }))
      .toBeVisible();
    await panelOf(scope).getByRole('button', { name: '패널 닫기' }).click();
    await expect
      .poll(() => scope.getByRole('complementary').all().length)
      .toBe(1);
    expect(tree.getByRole('treeitem', { selected: true }).query()).toBeNull();
  });
});

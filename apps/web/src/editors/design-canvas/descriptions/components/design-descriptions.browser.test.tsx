import {
  addScreenDescription,
  selectScreenDescriptions,
  selectScreenNodes,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent, type Locator } from 'vitest/browser';
import type * as Y from 'yjs';
import { clipMemory } from '@/editors/design-canvas/commands/lib/clip-text';
import {
  pointIn,
  clickOnCanvas,
  flowNode,
  waitForNode,
} from '@/editors/design-canvas/testing/canvas-pointer';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import {
  FRAME_CORNER,
  panelOf,
  pick,
  seedPanelDoc as seed,
} from '@/editors/design-canvas/testing/panel-fixture';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 900 };
const CUT_KEYS = '{Control>}x{/Control}';
const INSIDE = { x: 10, y: 10 };
/** 핀이 요소 왼쪽 위 모서리 바깥에 붙었는지 볼 때 모서리와의 최대 거리(화면 px) */
const PIN_NEAR = 8;
const LIST_SCREEN = 'SCR-010 공고 목록';
const OUTSIDE_FRAME = '프레임 밖';

async function open() {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
  const scope = screen.getByTestId('a');
  await waitForNode(scope.element(), seeded.button);
  return { doc: docs[0]!, seeded, scope };
}

const pinOf = (scope: Locator, label: string, screen = LIST_SCREEN) =>
  scope.getByRole('button', {
    name: `${screen} · 번호 핀 ${label}`,
    exact: true,
  });

const pinTool = (scope: Locator) =>
  scope
    .getByRole('toolbar', { name: '디자인 도구' })
    .getByRole('button', { name: '번호 핀' });

const pinCount = (scope: Locator) =>
  scope.element().querySelectorAll('[data-description-pin]').length;

const nodeIds = (doc: Y.Doc) => selectScreenNodes(doc).map((node) => node.id);

function seedPinned(doc: Y.Doc) {
  const seeded = seed(doc);
  addScreenDescription(doc, seeded.button, { title: '저장 선택', body: '' });
  return seeded;
}

const titles = (doc: Y.Doc) =>
  selectScreenDescriptions(doc).map((d) => `${d.number}:${d.title}`);

async function addDescription(panel: Locator, title: string, body = '') {
  await panel.getByRole('textbox', { name: '디스크립션 제목' }).fill(title);
  if (body) {
    await panel.getByRole('textbox', { name: '디스크립션 내용' }).fill(body);
  }
  await panel.getByRole('button', { name: '추가', exact: true }).click();
}

async function chooseOption(item: Locator, option: string) {
  await item.getByRole('button', { name: '디스크립션 옵션' }).click();
  await page.getByRole('menuitem', { name: option }).click();
}

describe('디자인 캔버스 디스크립션 · 번호 핀 (DS-1 ~ DS-4 · DS-6)', () => {
  useViewport(VIEWPORT);

  it('요소에 추가하면 핀이 붙고, 캔버스에서 보기로 그 핀을 고르고, 요소를 지우면 함께 사라졌다가 ⌘Z로 함께 돌아온다', async () => {
    const { doc, seeded, scope } = await open();
    await pick(scope, seeded.button, { x: 10, y: 10 });
    const panel = panelOf(scope);
    await expect
      .element(panel.getByText('요소 위에 다음 번호 핀(01)이 붙는다'))
      .toBeVisible();
    await addDescription(panel, '저장 선택', '회원만 보관한다');
    const added = panel.getByRole('listitem', { name: '디스크립션 01' });
    await expect.element(added.getByText('저장 선택')).toBeVisible();
    await expect.element(added.getByText('회원만 보관한다')).toBeVisible();
    await expect.element(pinOf(scope, '01')).toBeVisible();
    const pin = pinOf(scope, '01').element().getBoundingClientRect();
    const box = flowNode(
      scope.element(),
      seeded.button,
    ).getBoundingClientRect();
    expect(box.left - pin.right).toBeGreaterThanOrEqual(0);
    expect(box.left - pin.right).toBeLessThanOrEqual(PIN_NEAR);
    expect(box.top - pin.bottom).toBeGreaterThanOrEqual(0);
    expect(box.top - pin.bottom).toBeLessThanOrEqual(PIN_NEAR);

    await pick(scope, seeded.title, { x: 10, y: 10 });
    await expect
      .element(panel.getByText('요소 위에 다음 번호 핀(02)이 붙는다'))
      .toBeVisible();
    await addDescription(panel, '제목 규칙');
    await expect.element(pinOf(scope, '02')).toBeVisible();
    await pick(scope, seeded.memo, { x: 10, y: 10 });
    await expect
      .element(panel.getByText('요소 위에 다음 번호 핀(01)이 붙는다'))
      .toBeVisible();

    await pick(scope, seeded.frameA);
    const first = panel.getByRole('listitem', { name: '디스크립션 01' });
    await expect
      .element(panel.getByRole('listitem', { name: '디스크립션 02' }))
      .toBeVisible();
    await chooseOption(first, '캔버스에서 보기');
    await expect
      .element(panel.getByRole('heading', { name: '저장 버튼' }))
      .toBeVisible();
    await expect
      .element(pinOf(scope, '01'))
      .toHaveAttribute('aria-pressed', 'true');

    await pick(scope, seeded.button, { x: 10, y: 10 });
    await userEvent.keyboard('{Delete}');
    await vi.waitFor(() => expect(titles(doc)).toEqual(['1:제목 규칙']));
    await vi.waitFor(() => expect(pinCount(scope)).toBe(1));

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(titles(doc)).toEqual(['1:저장 선택', '2:제목 규칙']),
    );
    await expect.element(pinOf(scope, '01')).toBeVisible();
    await expect.element(pinOf(scope, '02')).toBeVisible();
  });

  it('번호 핀 도구(N)로 요소를 누르면 그 요소에 디스크립션 + 핀이 생기고 패널에서 바로 쓴다 (DS-2)', async () => {
    const { doc, seeded, scope } = await open();
    await pinTool(scope).click();
    const overlay = scope.getByTestId('pin-tool-overlay');
    await clickOnCanvas(
      overlay,
      pointIn(flowNode(scope.element(), seeded.memo)),
    );
    await expect.element(pinOf(scope, '01', OUTSIDE_FRAME)).toBeVisible();
    expect(overlay.query()).toBeNull();
    const panel = panelOf(scope);
    await expect
      .element(panel.getByRole('heading', { name: '검토 메모' }))
      .toBeVisible();
    const title = panel
      .getByRole('textbox', { name: '디스크립션 제목' })
      .first();
    await expect.element(title).toHaveFocus();
    await userEvent.keyboard('메모 설명{Enter}');
    await vi.waitFor(() => expect(titles(doc)).toEqual(['1:메모 설명']));
    expect(selectScreenDescriptions(doc)[0]?.target).toBe(seeded.memo);
  });

  it('번호 핀 도구로 프레임 빈 곳을 누르면 핀 없이 도구가 그대로이고, 요소에 붙였을 때만 선택 도구로 돌아간다 (DS-2 · 결정 8)', async () => {
    const { doc, seeded, scope } = await open();
    await pinTool(scope).click();
    const overlay = scope.getByTestId('pin-tool-overlay');
    const frame = flowNode(scope.element(), seeded.frameA);
    const box = frame.getBoundingClientRect();
    await clickOnCanvas(overlay, {
      x: box.left + FRAME_CORNER.x,
      y: box.top + FRAME_CORNER.y,
    });
    expect(selectScreenDescriptions(doc)).toEqual([]);
    expect(pinCount(scope)).toBe(0);
    await expect.element(overlay).toBeVisible();
    await expect
      .element(pinTool(scope))
      .toHaveAttribute('aria-pressed', 'true');

    await clickOnCanvas(
      overlay,
      pointIn(flowNode(scope.element(), seeded.button)),
    );
    await expect.element(pinOf(scope, '01')).toBeVisible();
    expect(overlay.query()).toBeNull();
    await expect
      .element(pinTool(scope))
      .toHaveAttribute('aria-pressed', 'false');
  });

  it('프레임마다 01부터인 핀도 접근성 이름에 화면 이름이 붙어 겹치지 않는다 (결정 9)', async () => {
    const { seeded, scope } = await open();
    for (const target of [seeded.button, seeded.memo]) {
      await pinTool(scope).click();
      await clickOnCanvas(
        scope.getByTestId('pin-tool-overlay'),
        pointIn(flowNode(scope.element(), target)),
      );
    }
    await expect.element(pinOf(scope, '01')).toBeVisible();
    await expect.element(pinOf(scope, '01', OUTSIDE_FRAME)).toBeVisible();
    const names = scope
      .getByRole('button', { name: /번호 핀 01$/ })
      .elements()
      .map((pin) => pin.getAttribute('aria-label'))
      .sort();
    expect(names).toEqual([
      `${LIST_SCREEN} · 번호 핀 01`,
      `${OUTSIDE_FRAME} · 번호 핀 01`,
    ]);
  });

  it('프레임에는 핀 없는 화면 디스크립션을 더하고, 설명 편집 · 설명 삭제한다 (CV-31 · DS-4)', async () => {
    const { doc, seeded, scope } = await open();
    await pick(scope, seeded.frameB);
    const panel = panelOf(scope);
    await panel
      .getByRole('button', { name: '화면 디스크립션 추가 (핀 없음)' })
      .click();
    await addDescription(panel, '저장함 화면');
    const item = panel.getByRole('listitem', { name: '화면 디스크립션' });
    await expect.element(item.getByText('저장함 화면')).toBeVisible();
    expect(pinCount(scope)).toBe(0);

    await chooseOption(item, '설명 편집');
    const title = panel.getByRole('textbox', { name: '디스크립션 제목' });
    await title.fill('저장한 공고 목록');
    await panel.getByRole('button', { name: '저장', exact: true }).click();
    await vi.waitFor(() =>
      expect(titles(doc)).toEqual(['null:저장한 공고 목록']),
    );

    await chooseOption(item, '설명 삭제');
    await vi.waitFor(() => expect(titles(doc)).toEqual([]));
    expect(selectScreenNodes(doc).some((n) => n.id === seeded.frameB)).toBe(
      true,
    );
  });

  it('핀이 붙은 요소나 그 요소를 품은 프레임은 ⌘X로 잘라내지 않는다 (CV-21 · AC-PE-07)', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seedPinned);
    const scope = screen.getByTestId('a');
    const doc = docs[0]!;
    await expect.element(pinOf(scope, '01')).toBeVisible();
    const before = clipMemory.read();

    await pick(scope, seeded.button, INSIDE);
    await userEvent.keyboard(CUT_KEYS);
    await pick(scope, seeded.frameA);
    await userEvent.keyboard(CUT_KEYS);
    expect(clipMemory.read()).toBe(before);

    await pick(scope, seeded.memo, INSIDE);
    await userEvent.keyboard(CUT_KEYS);
    await vi.waitFor(() => expect(nodeIds(doc)).not.toContain(seeded.memo));
    expect(nodeIds(doc)).toEqual(
      expect.arrayContaining([seeded.frameA, seeded.button]),
    );
    expect(titles(doc)).toEqual(['1:저장 선택']);
    expect(clipMemory.read()).not.toContain('저장 버튼');
    await expect.element(pinOf(scope, '01')).toBeVisible();
  });
});

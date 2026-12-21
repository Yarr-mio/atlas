import {
  addScreenDescription,
  type ScreenClick,
  setScreenClickAction,
  setStartScreen,
  updateScreenNode,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { addNode } from '@/editors/design-canvas/testing/add-node';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const GAP = 100;
const BUTTON = { x: 20, y: 700, width: 350, height: 48 };
const TOP_BUTTON = { x: 20, y: 80, width: 350, height: 48 };
const TITLE = { x: 20, y: 20, width: 200, height: 24 };
const PREVIEW = '화면 흐름 미리보기';
const FLOW = '화면 흐름 ·';
const LIST_PIN = 'SCR-010 공고 목록 · 번호 핀';
const ANY_PIN = /번호 핀/;
/** 미리보기 핀이 요소 왼쪽 위 모서리 바깥에 붙었는지 볼 때 모서리와의 최대 거리(화면 px) */
const PIN_NEAR = 8;
const BACK: ScreenClick = { action: 'back' };
const to = (target: string): ScreenClick => ({ action: 'navigate', target });

/** 카드 프레임 하나: 레이어 순서대로 가로로 놓는다 */
function addFrame(doc: Y.Doc, index: number, screenId: string, name: string) {
  const frame = addNode(doc, {
    type: 'frame',
    parent: null,
    rect: { ...PHONE, x: index * (PHONE.width + GAP), y: 0 },
    name,
  });
  updateScreenNode(doc, frame, { screenId });
  return frame;
}

interface ButtonInput {
  parent: string;
  name: string;
  click: ScreenClick;
  rect?: typeof BUTTON;
}

function addButton(
  doc: Y.Doc,
  { parent, name, click, rect = BUTTON }: ButtonInput,
) {
  const id = addNode(doc, { type: 'rectangle', parent, rect, name });
  setScreenClickAction(doc, id, click);
  return id;
}

/** 온보딩(첫 카드) · 공고 목록(시작) → 공고 상세 → 저장함. 상세에는 뒤로 가기 단추도 있다 */
function seed(doc: Y.Doc, withStart = true) {
  const onboarding = addFrame(doc, 0, 'SCR-001', '온보딩');
  const list = addFrame(doc, 1, 'SCR-010', '공고 목록');
  const detail = addFrame(doc, 2, 'SCR-012', '공고 상세');
  const saved = addFrame(doc, 3, 'SCR-020', '저장함');
  const title = addNode(doc, {
    type: 'text',
    parent: list,
    rect: TITLE,
    text: '공고 목록',
  });
  addButton(doc, { parent: onboarding, name: '시작하기', click: to(list) });
  const toDetail = addButton(doc, {
    parent: list,
    name: '상세 보기 버튼',
    click: to(detail),
  });
  addScreenDescription(doc, title, { title: '목록 제목', body: '' });
  addScreenDescription(doc, toDetail, { title: '상세 열기', body: '' });
  addButton(doc, { parent: detail, name: '공고 저장', click: to(saved) });
  addButton(doc, {
    parent: detail,
    name: '닫기',
    click: BACK,
    rect: TOP_BUTTON,
  });
  if (withStart) {
    setStartScreen(doc, list);
  }
}

async function openPreview() {
  const { screen } = await renderCollabDesignCanvas(seed);
  return start(screen);
}

async function start(
  screen: Awaited<ReturnType<typeof renderCollabDesignCanvas>>['screen'],
) {
  await screen.getByRole('button', { name: '미리보기' }).click();
  const dialog = screen.getByRole('dialog', { name: PREVIEW });
  await expect.element(dialog).toBeVisible();
  return { screen, dialog };
}

describe('화면 흐름 미리보기 (W07-02 · PV-1~4)', () => {
  useViewport(VIEWPORT);

  it('시작 화면부터 클릭 동작대로 이동 · 뒤로 · 처음부터 가고 Esc로 닫힌다 (AC-PE-06)', async () => {
    const { screen, dialog } = await openPreview();
    const title = dialog.getByRole('heading');
    await expect.element(title).toHaveTextContent(`${FLOW} SCR-010 공고 목록`);
    await expect
      .element(
        dialog.getByText('시작 화면: SCR-010 공고 목록 · 이동 1번째 화면'),
      )
      .toBeVisible();
    await expect
      .element(dialog.getByRole('button', { name: '뒤로' }))
      .toBeDisabled();

    await dialog
      .getByRole('button', {
        name: '상세 보기 버튼 · 클릭 → SCR-012 공고 상세',
      })
      .click();
    await expect.element(title).toHaveTextContent(`${FLOW} SCR-012 공고 상세`);
    await dialog
      .getByRole('button', { name: '공고 저장 · 클릭 → SCR-020 저장함' })
      .click();
    await expect.element(title).toHaveTextContent(`${FLOW} SCR-020 저장함`);
    await expect
      .element(
        dialog.getByText('시작 화면: SCR-010 공고 목록 · 이동 3번째 화면'),
      )
      .toBeVisible();

    await dialog.getByRole('button', { name: '뒤로' }).click();
    await expect.element(title).toHaveTextContent(`${FLOW} SCR-012 공고 상세`);
    await dialog.getByRole('button', { name: '닫기 · 클릭 → 뒤로' }).click();
    await expect.element(title).toHaveTextContent(`${FLOW} SCR-010 공고 목록`);

    await dialog
      .getByRole('button', {
        name: '상세 보기 버튼 · 클릭 → SCR-012 공고 상세',
      })
      .click();
    await dialog.getByRole('button', { name: '처음부터' }).click();
    await expect.element(title).toHaveTextContent(`${FLOW} SCR-010 공고 목록`);
    await expect
      .element(dialog.getByRole('button', { name: '뒤로' }))
      .toBeDisabled();

    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();
    await screen.getByRole('button', { name: '미리보기' }).click();
    await expect.element(title).toHaveTextContent(`${FLOW} SCR-010 공고 목록`);
    await dialog.getByRole('button', { name: '닫기', exact: true }).click();
    await expect.element(dialog).not.toBeInTheDocument();
  });

  it('시작 화면이 없으면 첫 카드 프레임부터 연다 (PV-1)', async () => {
    const { screen } = await renderCollabDesignCanvas((doc) =>
      seed(doc, false),
    );
    const { dialog } = await start(screen);
    await expect
      .element(dialog.getByRole('heading'))
      .toHaveTextContent(`${FLOW} SCR-001 온보딩`);
    await dialog
      .getByRole('button', { name: '시작하기 · 클릭 → SCR-010 공고 목록' })
      .click();
    await expect
      .element(dialog.getByRole('heading'))
      .toHaveTextContent(`${FLOW} SCR-010 공고 목록`);
  });

  it('캔버스와 같은 번호 핀이 같은 요소 위에 읽기 전용으로 보이고, 화면을 넘기면 그 화면 핀만 남는다 (PV-4 · C18)', async () => {
    const { dialog } = await openPreview();
    const pins = dialog.getByRole('img', { name: ANY_PIN });
    await expect.element(pins.first()).toBeVisible();
    expect(
      pins.elements().map((pin) => pin.getAttribute('aria-label')),
    ).toEqual([`${LIST_PIN} 01`, `${LIST_PIN} 02`]);
    expect(pins.elements().map((pin) => pin.textContent)).toEqual(['01', '02']);
    const second = dialog
      .getByRole('img', { name: `${LIST_PIN} 02`, exact: true })
      .element()
      .getBoundingClientRect();
    const target = dialog
      .getByRole('button', {
        name: '상세 보기 버튼 · 클릭 → SCR-012 공고 상세',
      })
      .element()
      .getBoundingClientRect();
    expect(target.left - second.right).toBeGreaterThanOrEqual(0);
    expect(target.left - second.right).toBeLessThanOrEqual(PIN_NEAR);
    expect(target.top - second.bottom).toBeGreaterThanOrEqual(0);
    expect(target.top - second.bottom).toBeLessThanOrEqual(PIN_NEAR);
    expect(dialog.getByRole('button', { name: ANY_PIN }).query()).toBeNull();

    await dialog
      .getByRole('button', {
        name: '상세 보기 버튼 · 클릭 → SCR-012 공고 상세',
      })
      .click();
    await expect
      .element(dialog.getByRole('heading'))
      .toHaveTextContent(`${FLOW} SCR-012 공고 상세`);
    expect(dialog.getByRole('img', { name: ANY_PIN }).query()).toBeNull();
  });

  it('창 전체를 덮는 읽기 전용 화면이고 위쪽 바에 댓글이 있다 (PV-3 · 4)', async () => {
    const { dialog } = await openPreview();
    const box = dialog.element().getBoundingClientRect();
    expect([box.width, box.height]).toEqual([VIEWPORT.width, VIEWPORT.height]);
    await expect
      .element(dialog.getByRole('button', { name: '댓글' }))
      .toHaveAttribute('aria-pressed', 'false');

    const text = dialog
      .element()
      .querySelector<HTMLElement>('[data-screen-node="text"]');
    expect(text?.textContent).toBe('공고 목록');
    await userEvent.dblClick(text!, { force: true });
    expect(
      dialog.element().querySelector('textarea, [contenteditable]'),
    ).toBeNull();
    expect(text?.textContent).toBe('공고 목록');
  });

  it('카드 프레임이 없으면 미리보기 단추가 꺼진다 (CV-E)', async () => {
    const { screen } = await renderCollabDesignCanvas(() => undefined);
    await expect
      .element(screen.getByRole('button', { name: '미리보기' }))
      .toBeDisabled();
  });
});

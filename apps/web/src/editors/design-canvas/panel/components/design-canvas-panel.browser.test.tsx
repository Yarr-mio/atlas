import {
  addScreenNode,
  type AddScreenNodeInput,
  screenClickAction,
  selectScreenNodes,
  setStartScreen,
  updateScreenNode,
} from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';
import { WEB_FONTS } from '@/shared/fonts';

const VIEWPORT = { width: 1280, height: 900 };
const FRAME_A = { x: 0, y: 0, width: 300, height: 400 };
const FRAME_B = { x: 400, y: 0, width: 300, height: 400 };
const BUTTON = { x: 40, y: 300, width: 200, height: 44 };
const TITLE = { x: 40, y: 60, width: 200, height: 30 };
const MEMO = { x: 0, y: 460, width: 200, height: 60 };
const NEW_WIDTH = 220;
/** 캔버스 배율과 상관없이 프레임 대비 너비 비율로 본다 */
const RATIO_DIGITS = 2;
const TABLET = { width: 768, height: 1024 };
/** 사용자가 고른 채우기 색(문서 데이터, 테마 색 아님) */
const PICKED = { r: 31, g: 92, b: 74 };
const HEX_BASE = 16;
const HEX_DIGITS = 2;
const pickedHex = `#${[PICKED.r, PICKED.g, PICKED.b]
  .map((channel) => channel.toString(HEX_BASE).padStart(HEX_DIGITS, '0'))
  .join('')}`;
const UNDO_KEYS = '{Control>}z{/Control}';
/** 프레임 왼쪽 위 빈 자리(자식이 없는 곳, 노드 기준 px) */
const FRAME_CORNER = { x: 6, y: 6 };

function add(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error(`${input.type} 노드를 만들지 못했다`);
  }
  return id;
}

/** SCR-010 공고 목록(시작) > 저장 버튼 · 제목 글, SCR-020 저장함, 프레임 밖 검토 메모 */
function seed(doc: Y.Doc) {
  const frameA = add(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME_A,
    name: '공고 목록',
  });
  updateScreenNode(doc, frameA, { screenId: 'SCR-010' });
  setStartScreen(doc, frameA);
  const button = add(doc, {
    type: 'rectangle',
    parent: frameA,
    rect: BUTTON,
    name: '저장 버튼',
  });
  const title = add(doc, {
    type: 'text',
    parent: frameA,
    rect: TITLE,
    text: '공고 목록',
  });
  const frameB = add(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME_B,
    name: '저장함',
  });
  updateScreenNode(doc, frameB, { screenId: 'SCR-020' });
  const memo = add(doc, {
    type: 'rectangle',
    parent: null,
    rect: MEMO,
    name: '검토 메모',
  });
  return { frameA, frameB, button, title, memo };
}

const nodeView = (doc: Y.Doc, id: string) =>
  selectScreenNodes(doc).find((node) => node.id === id)!;

function nodeOf(scope: Locator, id: string): HTMLElement {
  const node = scope
    .element()
    .querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`);
  if (!node) {
    throw new Error(`노드 ${id}가 없다`);
  }
  return node;
}

/** 캔버스에서 노드를 눌러 고른다. 프레임은 자식 없는 왼쪽 위를 누른다 */
async function pick(scope: Locator, id: string, position = FRAME_CORNER) {
  await vi.waitFor(() => nodeOf(scope, id));
  await scope.getByTestId(`rf__node-${id}`).click({ position });
}

const panelOf = (scope: Locator) => scope.getByRole('complementary');

async function choose(screen: Locator, label: string, option: string) {
  await screen.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option }).click();
}

describe('디자인 캔버스 오른쪽 패널 (CV-30 · 31 · 32)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('요소를 고르면 요소 패널이 열리고, 이름 · 크기 · 모양 칸이 캔버스에 바로 보인다', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
    const [doc] = docs;
    const scope = screen.getByTestId('a');
    await pick(scope, seeded.button);

    const panel = panelOf(scope);
    await expect
      .element(panel.getByRole('heading', { name: '저장 버튼' }))
      .toBeVisible();
    await expect
      .element(panel.getByText('사각형 · SCR-010 공고 목록 안'))
      .toBeVisible();
    for (const section of ['디스크립션', '관련 요구사항 · 정책']) {
      await expect
        .element(panel.getByRole('region', { name: section }))
        .toBeVisible();
    }
    expect(panel.getByText('개발', { exact: true }).query()).toBeNull();
    await expect
      .element(panel.getByRole('textbox', { name: '모서리 반경' }))
      .toBeVisible();
    expect(panel.getByRole('combobox', { name: '글꼴' }).query()).toBeNull();

    await panel.getByRole('textbox', { name: '이름' }).fill('관심 공고 저장');
    await panel.getByRole('textbox', { name: '너비' }).fill(String(NEW_WIDTH));
    await panel.getByLabelText('채우기', { exact: true }).fill(pickedHex);
    await vi.waitFor(() =>
      expect(nodeView(doc!, seeded.button)).toMatchObject({
        name: '관심 공고 저장',
        width: NEW_WIDTH,
        design: { fill: pickedHex },
      }),
    );
    await expect
      .element(panel.getByRole('heading', { name: '관심 공고 저장' }))
      .toBeVisible();
    await expect
      .element(scope.getByRole('img', { name: '관심 공고 저장' }))
      .toBeVisible();
    const widthOf = (id: string) =>
      nodeOf(scope, id).getBoundingClientRect().width;
    await expect
      .poll(() => widthOf(seeded.button) / widthOf(seeded.frameA))
      .toBeCloseTo(NEW_WIDTH / FRAME_A.width, RATIO_DIGITS);
    expect(
      getComputedStyle(nodeOf(scope, seeded.button).querySelector('rect')!)
        .fill,
    ).toBe(`rgb(${PICKED.r}, ${PICKED.g}, ${PICKED.b})`);
  });

  it('텍스트를 고르면 글꼴 칸이 있고, 고른 글꼴을 받아 캔버스 글자에 반영한다', async () => {
    const { screen, seeded } = await renderCollabDesignCanvas(seed);
    const scope = screen.getByTestId('a');
    await pick(scope, seeded.title, { x: 4, y: 4 });
    const panel = panelOf(scope);
    await expect
      .element(panel.getByText('텍스트 · SCR-010 공고 목록 안'))
      .toBeVisible();
    expect(
      panel.getByRole('textbox', { name: '모서리 반경' }).query(),
    ).toBeNull();

    await choose(panel, '글꼴', '고운돋움');
    const text = () =>
      nodeOf(scope, seeded.title).querySelector<HTMLElement>(
        '[data-screen-node="text"]',
      )!;
    await expect
      .poll(() => getComputedStyle(text()).fontFamily)
      .toContain(WEB_FONTS.gowun_dodum.family);
  });

  it('최상위 프레임을 고르면 프레임 패널: 화면 ID · 크기 목록 · 시작 화면은 문서에 하나', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
    const [doc] = docs;
    const scope = screen.getByTestId('a');
    await pick(scope, seeded.frameB);

    const panel = panelOf(scope);
    await expect
      .element(panel.getByRole('heading', { name: 'SCR-020 저장함' }))
      .toBeVisible();
    for (const section of ['개발', '화면 디스크립션', '관련 요구사항 · 정책']) {
      await expect
        .element(panel.getByRole('region', { name: section }))
        .toBeVisible();
    }
    expect(
      panel.getByRole('combobox', { name: '클릭 동작' }).query(),
    ).toBeNull();

    await panel.getByRole('textbox', { name: '화면 ID' }).fill('SCR-021');
    await panel
      .getByRole('textbox', { name: '화면 경로' })
      .fill('알림톡 / 저장함');
    await choose(panel, '크기', '태블릿 · 768 × 1024');
    await vi.waitFor(() =>
      expect(nodeView(doc!, seeded.frameB)).toMatchObject({
        screenId: 'SCR-021',
        screenPath: '알림톡 / 저장함',
        ...TABLET,
      }),
    );
    await expect
      .element(scope.getByText('SCR-021', { exact: true }))
      .toBeVisible();

    const start = panel.getByRole('checkbox', { name: '시작 화면으로 지정' });
    await expect.element(start).not.toBeChecked();
    await start.click();
    await vi.waitFor(() =>
      expect(
        selectScreenNodes(doc!)
          .filter((node) => node.start)
          .map((node) => node.id),
      ).toEqual([seeded.frameB]),
    );
    await expect.element(start).toBeChecked();
    await expect
      .element(scope.getByText('시작', { exact: true }))
      .toBeVisible();
    expect(scope.getByText('시작', { exact: true }).all()).toHaveLength(1);
  });

  it('클릭 동작: 프레임 안 요소는 동작 없음 · 프레임 이동 · 뒤로 가기, 프레임 밖은 안내', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
    const [doc] = docs;
    const scope = screen.getByTestId('a');
    const click = () =>
      screenClickAction(selectScreenNodes(doc!), seeded.button);
    await pick(scope, seeded.button);
    const panel = panelOf(scope);
    const select = panel.getByRole('combobox', { name: '클릭 동작' });
    await expect.element(select).toHaveTextContent('동작 없음');

    await choose(panel, '클릭 동작', 'SCR-020 저장함으로 이동');
    await vi.waitFor(() =>
      expect(click()).toEqual({ action: 'navigate', target: seeded.frameB }),
    );
    await choose(panel, '클릭 동작', '뒤로 가기');
    await vi.waitFor(() => expect(click()).toEqual({ action: 'back' }));
    await choose(panel, '클릭 동작', '동작 없음');
    await vi.waitFor(() => expect(click()).toEqual({ action: 'none' }));

    await pick(scope, seeded.memo, { x: 4, y: 4 });
    await expect
      .element(panel.getByRole('heading', { name: '검토 메모' }))
      .toBeVisible();
    await expect
      .element(
        panel.getByText(
          '레이어를 프레임 안에 놓으면 클릭 동작을 연결할 수 있습니다',
        ),
      )
      .toBeVisible();
    expect(
      panel.getByRole('combobox', { name: '클릭 동작' }).query(),
    ).toBeNull();
  });

  it('두 사람: 한쪽 패널에서 고친 이름 · 클릭 동작이 다른 쪽 패널 · 캔버스에 바로 보인다', async () => {
    const { screen, seeded } = await renderCollabDesignCanvas(seed, ['a', 'b']);
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    await pick(a, seeded.button);
    await pick(b, seeded.button);

    await panelOf(a).getByRole('textbox', { name: '이름' }).fill('저장하기');
    await choose(panelOf(a), '클릭 동작', 'SCR-020 저장함으로 이동');
    await expect
      .element(panelOf(b).getByRole('textbox', { name: '이름' }))
      .toHaveValue('저장하기');
    await expect
      .element(panelOf(b).getByRole('combobox', { name: '클릭 동작' }))
      .toHaveTextContent('SCR-020 저장함으로 이동');
    await expect
      .element(b.getByRole('img', { name: '저장하기' }))
      .toBeVisible();
  });

  it('패널 입력은 ⌘Z로 되돌린다', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
    const [doc] = docs;
    const scope = screen.getByTestId('a');
    await pick(scope, seeded.frameA);
    const name = panelOf(scope).getByRole('textbox', { name: '프레임 이름 *' });
    await name.fill('공고 홈');
    await vi.waitFor(() =>
      expect(nodeView(doc!, seeded.frameA).name).toBe('공고 홈'),
    );
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(nodeView(doc!, seeded.frameA).name).toBe('공고 목록'),
    );
    await expect.element(name).toHaveValue('공고 목록');
  });
});

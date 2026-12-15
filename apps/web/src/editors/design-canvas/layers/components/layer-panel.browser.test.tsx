import {
  addScreenNode,
  type AddScreenNodeInput,
  selectScreenNodes,
  selectStoryboardFrames,
  updateScreenNode,
} from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';

const VIEWPORT = { width: 1280, height: 900 };
const DRAG_STEPS = 10;
const UNDO_KEYS = '{Control>}z{/Control}';
/** 행(28px) 안 세로 자리: 위 가장자리 · 가운데 · 아래 가장자리 */
const ROW_TOP = 3;
const ROW_MIDDLE = 14;
const ROW_BOTTOM = 25;
const ROW_X = 120;

function add(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error(`${input.type} 노드를 만들지 못했다`);
  }
  return id;
}

/** 프레임 SCR-010 공고 목록 > (그룹 헤더 > 텍스트 제목) · 저장 버튼, 프레임 SCR-012 공고 상세, 프레임 밖 검토 메모 */
function seed(doc: Y.Doc) {
  const list = add(doc, {
    type: 'frame',
    parent: null,
    rect: { x: 0, y: 0, width: 300, height: 400 },
    name: '공고 목록',
  });
  updateScreenNode(doc, list, { screenId: 'SCR-010' });
  const header = add(doc, {
    type: 'group',
    parent: list,
    rect: { x: 20, y: 20, width: 200, height: 60 },
    name: '헤더',
  });
  const title = add(doc, {
    type: 'text',
    parent: header,
    rect: { x: 10, y: 10, width: 100, height: 24 },
    name: '제목',
    text: '공고',
  });
  const button = add(doc, {
    type: 'rectangle',
    parent: list,
    rect: { x: 20, y: 200, width: 120, height: 40 },
    name: '저장 버튼',
  });
  const detail = add(doc, {
    type: 'frame',
    parent: null,
    rect: { x: 400, y: 0, width: 300, height: 400 },
    name: '공고 상세',
  });
  updateScreenNode(doc, detail, { screenId: 'SCR-012' });
  const memo = add(doc, {
    type: 'rectangle',
    parent: null,
    rect: { x: 0, y: 500, width: 200, height: 60 },
    name: '검토 메모',
  });
  return { list, header, title, button, detail, memo };
}

async function renderLayers(labels: readonly string[] = ['a']) {
  const { screen, docs, seeded } = await renderCollabDesignCanvas(seed, labels);
  const tree = screen.getByTestId('a').getByRole('tree', { name: '레이어' });
  await expect
    .element(tree.getByRole('treeitem', { name: '검토 메모' }))
    .toBeVisible();
  return { screen, docs, doc: docs[0]!, seeded, tree };
}

const row = (tree: Locator, name: string) =>
  tree.getByRole('treeitem', { name, exact: true });

const rowNames = (tree: Locator) =>
  tree
    .getByRole('treeitem')
    .elements()
    .map((el) => el.getAttribute('aria-label'));

const nodeOf = (scope: Locator, id: string) =>
  page.elementLocator(
    scope.element().querySelector(`.react-flow__node[data-id="${id}"]`)!,
  );

const placeOf = (doc: Y.Doc, id: string) => {
  const node = selectScreenNodes(doc).find((n) => n.id === id)!;
  return { parent: node.parent, index: node.index };
};

const drag = (from: Locator, to: Locator, y: number) =>
  userEvent.dragAndDrop(from, to, {
    targetPosition: { x: ROW_X, y },
    steps: DRAG_STEPS,
  });

describe('디자인 캔버스 레이어 열(CV-34 · W06-03)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('레이어 순서대로 깊이만큼 들여 쓴 행과 종류를 보이고, ▾/▸로 접고 편다', async () => {
    const { tree, screen } = await renderLayers();
    expect(rowNames(tree)).toEqual([
      'SCR-010 공고 목록',
      '헤더',
      '제목',
      '저장 버튼',
      'SCR-012 공고 상세',
      '검토 메모',
    ]);
    await expect.element(row(tree, '제목')).toHaveAttribute('aria-level', '3');
    await expect
      .element(row(tree, '헤더').getByText('그룹', { exact: true }))
      .toBeVisible();
    await expect
      .element(
        screen.getByTestId('a').getByRole('heading', { name: /레이어\s*6/ }),
      )
      .toBeVisible();

    await tree.getByRole('button', { name: 'SCR-010 공고 목록 접기' }).click();
    expect(rowNames(tree)).toEqual([
      'SCR-010 공고 목록',
      'SCR-012 공고 상세',
      '검토 메모',
    ]);
    await expect
      .element(row(tree, 'SCR-010 공고 목록'))
      .toHaveAttribute('aria-expanded', 'false');
    await tree
      .getByRole('button', { name: 'SCR-010 공고 목록 펼치기' })
      .click();
    await expect.element(row(tree, '제목')).toBeVisible();
  });

  it('행을 누르면 캔버스에서 고르고, Shift · ⌘로 더한다. 캔버스에서 고르면 접힌 부모가 펼쳐지고 그 행이 강조된다', async () => {
    const { screen, tree, seeded } = await renderLayers();
    const scope = screen.getByTestId('a');
    await row(tree, '저장 버튼').click();
    await expect.element(nodeOf(scope, seeded.button)).toHaveClass(/selected/);
    await row(tree, '검토 메모').click({ modifiers: ['Shift'] });
    await expect.element(nodeOf(scope, seeded.button)).toHaveClass(/selected/);
    await expect.element(nodeOf(scope, seeded.memo)).toHaveClass(/selected/);
    await row(tree, '저장 버튼').click({ modifiers: ['ControlOrMeta'] });
    await expect
      .element(nodeOf(scope, seeded.button))
      .not.toHaveClass(/selected/);

    await tree.getByRole('button', { name: 'SCR-010 공고 목록 접기' }).click();
    await expect.element(row(tree, '제목')).not.toBeInTheDocument();
    // 캔버스에서 그룹 안 요소를 누르면 그룹을 고른다(CV-11, 안쪽 바로 고르기는 W06-06)
    await nodeOf(scope, seeded.title).click();
    await expect
      .element(row(tree, '헤더'))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(row(tree, '검토 메모'))
      .toHaveAttribute('aria-selected', 'false');
  });

  it('실제 포인터로 행 사이에 끌어 놓으면 순서가 바뀌고(표시선), 최상위 프레임 순서를 따라 스토리보드 순서가 바뀐다. ⌘Z 한 번에 돌아온다', async () => {
    const { doc, tree, seeded } = await renderLayers();
    const detail = row(tree, 'SCR-012 공고 상세');
    const target = row(tree, 'SCR-010 공고 목록');

    await userEvent.hover(detail);
    await userEvent.pointer([{ keys: '[MouseLeft>]' }]);
    await userEvent.hover(row(tree, '헤더'));
    await userEvent.hover(target, { position: { x: ROW_X, y: ROW_TOP } });
    await expect.element(target).toHaveAttribute('data-drop', 'before');
    await expect
      .element(tree.getByTestId('layer-drop-line'))
      .toBeInTheDocument();
    await userEvent.pointer([{ keys: '[/MouseLeft]' }]);

    await vi.waitFor(() =>
      expect(
        selectStoryboardFrames(selectScreenNodes(doc)).map((n) => n.id),
      ).toEqual([seeded.detail, seeded.list]),
    );
    expect(rowNames(tree)[0]).toBe('SCR-012 공고 상세');
    await expect
      .element(tree.getByTestId('layer-drop-line'))
      .not.toBeInTheDocument();

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(
        selectStoryboardFrames(selectScreenNodes(doc)).map((n) => n.id),
      ).toEqual([seeded.list, seeded.detail]),
    );
  });

  it('프레임 · 그룹 행 가운데에 놓으면 그 안(자식)으로 넣고 ⌘Z 한 번에 돌아온다. 프레임 밖 최상위 사이에 놓으면 꺼낸다', async () => {
    const { doc, tree, seeded } = await renderLayers();

    await drag(row(tree, '검토 메모'), row(tree, '헤더'), ROW_MIDDLE);
    await vi.waitFor(() =>
      expect(placeOf(doc, seeded.memo)).toEqual({
        parent: seeded.header,
        index: 1,
      }),
    );
    await expect
      .element(row(tree, '검토 메모'))
      .toHaveAttribute('aria-level', '3');
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(placeOf(doc, seeded.memo)).toEqual({ parent: null, index: 2 }),
    );

    await drag(
      row(tree, '저장 버튼'),
      row(tree, 'SCR-012 공고 상세'),
      ROW_BOTTOM,
    );
    await vi.waitFor(() =>
      expect(placeOf(doc, seeded.button)).toEqual({ parent: null, index: 2 }),
    );
    await expect
      .element(row(tree, '저장 버튼'))
      .toHaveAttribute('aria-level', '1');
    expect(selectStoryboardFrames(selectScreenNodes(doc))).toHaveLength(2);
  });

  it('자기 자신 · 자기 하위 안으로는 놓을 수 없고 문서가 바뀌지 않는다', async () => {
    const { doc, tree, seeded } = await renderLayers();
    const list = row(tree, 'SCR-010 공고 목록');
    const header = row(tree, '헤더');

    await userEvent.hover(list);
    await userEvent.pointer([{ keys: '[MouseLeft>]' }]);
    await userEvent.hover(header, { position: { x: ROW_X, y: ROW_MIDDLE } });
    await userEvent.hover(header, {
      position: { x: ROW_X, y: ROW_MIDDLE + 1 },
    });
    expect(header.element().hasAttribute('data-drop')).toBe(false);
    await userEvent.pointer([{ keys: '[/MouseLeft]' }]);

    await drag(row(tree, '헤더'), row(tree, '제목'), ROW_MIDDLE);
    expect(placeOf(doc, seeded.list)).toEqual({ parent: null, index: 0 });
    expect(placeOf(doc, seeded.header)).toEqual({
      parent: seeded.list,
      index: 0,
    });
  });

  it('한 화면에서 옮긴 레이어가 같은 문서를 연 다른 화면의 레이어 열에도 보인다', async () => {
    const { screen, tree } = await renderLayers(['a', 'b']);
    const other = screen.getByTestId('b').getByRole('tree', { name: '레이어' });
    await expect.element(row(other, '검토 메모')).toBeVisible();

    await drag(row(tree, '검토 메모'), row(tree, 'SCR-010 공고 목록'), ROW_TOP);
    await vi.waitFor(() => expect(rowNames(other)[0]).toBe('검토 메모'));
  });
});

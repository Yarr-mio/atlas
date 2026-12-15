import {
  addScreenNode,
  type AddScreenNodeInput,
  selectScreenNodes,
  setScreenNodeOrder,
  setStartScreen,
  updateScreenNode,
} from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import { renderCollabDesignCanvas } from '@/editors/design-canvas/testing/collab-design-canvas-page';

const VIEWPORT = { width: 1280, height: 1400 };
const FRAME = { x: 0, y: 0, width: 300, height: 400 };
/** 프레임 오른쪽 변(300)을 50px 넘는 요소 */
const OVERFLOWING = { x: 250, y: 40, width: 100, height: 40 };
const BACK = { x: 400, y: 0, width: 120, height: 80 };
const FRONT = { x: 460, y: 40, width: 120, height: 80 };
const LINE = { x: 400, y: 200, width: 120, height: 40 };
const ARROW = { x: 400, y: 260, width: 120, height: 40 };
const FREEHAND = { x: 400, y: 320, width: 120, height: 40 };
/** 높이 0인 가로 직선 */
const FLAT_LINE = { x: 400, y: 380, width: 120, height: 0 };
const SCRIBBLE = [
  { x: 0, y: 20 },
  { x: 30, y: 0 },
  { x: 60, y: 40 },
  { x: 120, y: 10 },
];
/** 원점에서 멀리 떨어진 최상위 프레임과 그 자식(위치는 부모 기준) */
const FAR_FRAME = { x: 2000, y: 1200, width: 300, height: 400 };
const FAR_CHILD = { x: 40, y: 40, width: 100, height: 40 };
const DRAG = { x: 40, y: 30 };
const DRAG_STEPS = 10;
/** 요소 안 가로 자리 비율: 프레임 안 왼쪽 · 프레임 밖 오른쪽 */
const INSIDE_PART = 0.25;
const OUTSIDE_PART = 0.75;
const HALF = 2;
/** 패널이 열려 캔버스가 고른 노드 쪽으로 움직이는 동안 기다리는 간격(ms) */
const SETTLE_MS = 150;

/** 화면 위치가 한 간격 동안 그대로인지(캔버스 이동 애니메이션이 끝났는지) */
async function settled(element: Element): Promise<boolean> {
  const before = element.getBoundingClientRect();
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  const after = element.getBoundingClientRect();
  return before.left === after.left && before.top === after.top;
}

function add(doc: Y.Doc, input: AddScreenNodeInput): string {
  const id = addScreenNode(doc, input);
  if (id === null) {
    throw new Error(`${input.type} 노드를 만들지 못했다`);
  }
  return id;
}

/** 고정 문서: 시작 프레임 안 넘치는 버튼 · 겹친 두 상자 · 직선 · 화살표 · 자유선 */
function seed(doc: Y.Doc) {
  const frame = add(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME,
    name: '공고 목록',
  });
  updateScreenNode(doc, frame, { screenId: 'SCR-010' });
  setStartScreen(doc, frame);
  const button = add(doc, {
    type: 'rectangle',
    parent: frame,
    rect: OVERFLOWING,
    name: '상세 보기 버튼',
  });
  const back = add(doc, {
    type: 'rectangle',
    parent: null,
    rect: BACK,
    name: '뒤 상자',
  });
  const front = add(doc, {
    type: 'ellipse',
    parent: null,
    rect: FRONT,
    name: '앞 타원',
  });
  const line = add(doc, { type: 'line', parent: null, rect: LINE });
  const arrow = add(doc, { type: 'arrow', parent: null, rect: ARROW });
  const flat = add(doc, {
    type: 'line',
    parent: null,
    rect: FLAT_LINE,
    name: '가로 직선',
  });
  const freehand = add(doc, {
    type: 'freehand',
    parent: null,
    rect: FREEHAND,
    points: SCRIBBLE,
  });
  return { frame, button, back, front, line, flat, arrow, freehand };
}

function nodeOf(scope: Element, id: string): HTMLElement {
  const node = scope.querySelector<HTMLElement>(
    `.react-flow__node[data-id="${id}"]`,
  );
  if (!node) {
    throw new Error(`노드 ${id}가 없다`);
  }
  return node;
}

/** 그 화면 점에서 맨 위에 보이는(눌리는) 노드 id. clip-path로 잘린 곳은 눌리지 않는다 */
function topNodeAt(x: number, y: number): string | null {
  return (
    document
      .elementFromPoint(x, y)
      ?.closest('.react-flow__node')
      ?.getAttribute('data-id') ?? null
  );
}

describe('디자인 캔버스 렌더 (W06-01)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('프레임은 부모 노드다: 안의 요소는 프레임 밖으로 잘려 보이고, 이름표에 화면 ID · 시작이 보인다', async () => {
    const { screen, seeded } = await renderCollabDesignCanvas(seed);
    const scope = screen.getByTestId('a');
    await vi.waitFor(() => nodeOf(scope.element(), seeded.button));
    const button = nodeOf(scope.element(), seeded.button);
    expect(button.style.clipPath).toBe('inset(-40px 50px -320px -250px)');

    const box = button.getBoundingClientRect();
    const y = box.top + box.height / HALF;
    expect(topNodeAt(box.left + box.width * INSIDE_PART, y)).toBe(
      seeded.button,
    );
    expect(topNodeAt(box.left + box.width * OUTSIDE_PART, y)).not.toBe(
      seeded.button,
    );

    const frame = scope.getByRole('group', { name: '공고 목록' });
    await expect.element(frame).toBeVisible();
    await expect.element(scope.getByText('SCR-010')).toBeVisible();
    await expect.element(scope.getByText('시작')).toBeVisible();
    await expect.element(scope.getByText('화면 1 · 레이어 8')).toBeVisible();
  });

  it('레이어 순서대로 겹치고, 순서를 바꾸면 겹침도 바뀐다', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
    const scope = screen.getByTestId('a').element();
    await vi.waitFor(() => nodeOf(scope, seeded.front));
    const overlap = () => {
      const back = nodeOf(scope, seeded.back).getBoundingClientRect();
      const front = nodeOf(scope, seeded.front).getBoundingClientRect();
      return {
        x: (front.left + back.right) / HALF,
        y: (front.top + back.bottom) / HALF,
      };
    };
    let at = overlap();
    expect(topNodeAt(at.x, at.y)).toBe(seeded.front);

    setScreenNodeOrder(docs[0]!, seeded.front, 0);
    await vi.waitFor(() => {
      at = overlap();
      expect(topNodeAt(at.x, at.y)).toBe(seeded.back);
    });
  });

  it('직선 · 화살표 · 자유선은 연결선이 아닌 노드(SVG)로 보인다', async () => {
    const { screen, seeded } = await renderCollabDesignCanvas(seed);
    const scope = screen.getByTestId('a').element();
    await vi.waitFor(() => nodeOf(scope, seeded.freehand));
    for (const id of [seeded.line, seeded.arrow, seeded.freehand]) {
      expect(nodeOf(scope, id).querySelector('polyline')).not.toBeNull();
    }
    expect(
      nodeOf(scope, seeded.arrow)
        .querySelector('polyline')
        ?.getAttribute('marker-end'),
    ).toMatch(/^url\(#arrow/);
    expect(
      nodeOf(scope, seeded.freehand)
        .querySelector('polyline')
        ?.getAttribute('points'),
    ).toBe('0,20 30,0 60,40 120,10');
    expect(scope.querySelectorAll('.react-flow__edge')).toHaveLength(0);
    await expect
      .element(screen.getByRole('img', { name: '화살표' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('img', { name: '가로 직선' }))
      .toBeVisible();
  });

  it('누르면 하나를 고르고, 끌면 부모 기준 위치가 문서에 쓰인다', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seed);
    const a = screen.getByTestId('a');
    await vi.waitFor(() => nodeOf(a.element(), seeded.button));
    const button = a.getByRole('img', { name: '상세 보기 버튼' });
    await button.click({ position: { x: 10, y: 10 } });
    await vi.waitFor(() =>
      expect(nodeOf(a.element(), seeded.button).classList).toContain(
        'selected',
      ),
    );

    await expect
      .element(a.getByRole('complementary', { name: '상세 보기 버튼' }))
      .toBeVisible();
    await expect.poll(() => settled(button.element())).toBe(true);
    const from = button.element().getBoundingClientRect();
    const scope = a.element().getBoundingClientRect();
    const grab = { x: 10, y: from.height / HALF };
    await userEvent.dragAndDrop(button, a, {
      sourcePosition: grab,
      targetPosition: {
        // 프레임 안쪽(왼쪽)으로 끌어 프레임 자식으로 남긴다(놓은 곳의 프레임이 부모, W06-05)
        x: from.left - scope.left + grab.x - DRAG.x,
        y: from.top - scope.top + grab.y + DRAG.y,
      },
      steps: DRAG_STEPS,
    });
    await vi.waitFor(() => {
      const moved = selectScreenNodes(docs[0]!).find(
        (node) => node.id === seeded.button,
      );
      expect(moved?.parent).toBe(seeded.frame);
      expect(moved?.x).toBeLessThan(OVERFLOWING.x);
      expect(moved?.y).toBeGreaterThan(OVERFLOWING.y);
    });
  });

  it('원점에서 떨어진 프레임의 자식을 고르면 패널이 열려도 그 요소가 화면 안에 남는다', async () => {
    const { screen, seeded } = await renderCollabDesignCanvas((doc) => {
      const frame = add(doc, {
        type: 'frame',
        parent: null,
        rect: FAR_FRAME,
        name: '먼 화면',
      });
      const child = add(doc, {
        type: 'rectangle',
        parent: frame,
        rect: FAR_CHILD,
        name: '먼 화면 버튼',
      });
      return { child };
    });
    const a = screen.getByTestId('a');
    await vi.waitFor(() => nodeOf(a.element(), seeded.child));
    const child = a.getByRole('img', { name: '먼 화면 버튼' });
    await child.click({ position: { x: 10, y: 10 } });
    await expect
      .element(a.getByRole('complementary', { name: '먼 화면 버튼' }))
      .toBeVisible();
    await expect.poll(() => settled(child.element())).toBe(true);

    const shown = a
      .getByTestId('rf__wrapper')
      .element()
      .getBoundingClientRect();
    const box = child.element().getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(shown.left);
    expect(box.top).toBeGreaterThanOrEqual(shown.top);
    expect(box.right).toBeLessThanOrEqual(shown.right);
    expect(box.bottom).toBeLessThanOrEqual(shown.bottom);
  });

  it('두 provider: 한쪽에서 만든 · 고친 노드가 다른 쪽에 보인다', async () => {
    const { screen, docs, seeded } = await renderCollabDesignCanvas(seed, [
      'a',
      'b',
    ]);
    const b = screen.getByTestId('b');
    await vi.waitFor(() => nodeOf(b.element(), seeded.button));
    const text = add(docs[0]!, {
      type: 'text',
      parent: seeded.frame,
      rect: { x: 20, y: 120, width: 200, height: 24 },
      text: '청년 창작 지원사업',
    });
    updateScreenNode(docs[0]!, seeded.back, { name: '바뀐 상자' });
    await expect
      .element(b.getByTestId('rf__wrapper').getByText('청년 창작 지원사업'))
      .toBeVisible();
    await expect
      .element(b.getByRole('img', { name: '바뀐 상자' }))
      .toBeVisible();
    expect(
      selectScreenNodes(docs[1]!).find((node) => node.id === text)?.parent,
    ).toBe(seeded.frame);
  });
});

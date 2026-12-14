import {
  addPolicyTable,
  ensureSchemaVersion,
  selectCanvasNodes,
} from '@polaris/doc-model';
import { useRef } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { PolicyEditor } from '@/editors/policy';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1280, height: 900 };
const BOX = { width: 1200, height: 760 };
/** 피그마 C23 · C03: 개수 · 확대 조절은 캔버스 가장자리에서 16px */
const PANEL_INSET = 16;
const EMPTY_CARD_WIDTH = 360;
/** 화면을 표들에서 멀리 밀어 둔다(휠 한 번에 옮기는 px · 횟수) */
const PAN_DELTA = 600;
const PAN_TIMES = 5;
/** W04 배치처럼 가로로 늘어선 표 */
const TABLE_STEP_X = 1000;
const ADD_TIMES = 3;

function Editor({ doc }: { doc: Y.Doc }) {
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope);
  return (
    <div ref={scope} data-testid="editor" style={BOX}>
      <PolicyEditor doc={doc} undoOrigin={undoOrigin} />
    </div>
  );
}

function docWithTables(count: number): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  for (let index = 0; index < count; index += 1) {
    addPolicyTable(doc, {
      title: `표${index + 1}`,
      at: { x: index * TABLE_STEP_X, y: 0 },
    });
  }
  return doc;
}

const canvasOf = (root: HTMLElement): DOMRect => {
  const canvas = root.querySelector('.react-flow');
  if (!canvas) {
    throw new Error('캔버스가 없다');
  }
  return canvas.getBoundingClientRect();
};

const nodeRect = (root: HTMLElement, id: string): DOMRect => {
  const node = root.querySelector(`.react-flow__node[data-id="${id}"]`);
  if (!node) {
    throw new Error(`노드 ${id}가 그려지지 않았다`);
  }
  return node.getBoundingClientRect();
};

const within = (outer: DOMRect, inner: DOMRect, margin = 0): boolean =>
  inner.left >= outer.left + margin &&
  inner.top >= outer.top + margin &&
  inner.right <= outer.right - margin &&
  inner.bottom <= outer.bottom - margin;

const overlaps = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function addTable(screen: Awaited<ReturnType<typeof render>>) {
  await screen.getByRole('button', { name: '표 추가' }).click();
  await screen.getByRole('textbox', { name: '표 이름' }).fill('새 정책');
  await screen.getByRole('button', { name: '추가', exact: true }).click();
}

const newTableId = (doc: Y.Doc, before: readonly string[]): string => {
  const added = selectCanvasNodes(doc).find(({ id }) => !before.includes(id));
  if (!added) {
    throw new Error('새 표가 없다');
  }
  return added.id;
};

/** 새 표가 화면 안에 보이고 다른 표와 겹치지 않는다 */
async function expectShownApart(root: HTMLElement, doc: Y.Doc, id: string) {
  await vi.waitFor(() =>
    expect(within(canvasOf(root), nodeRect(root, id))).toBe(true),
  );
  const added = nodeRect(root, id);
  for (const other of selectCanvasNodes(doc)) {
    const node = root.querySelector(`.react-flow__node[data-id="${other.id}"]`);
    if (other.id !== id && node) {
      expect(overlaps(added, node.getBoundingClientRect())).toBe(false);
    }
  }
}

describe('정책 캔버스 배치 · 여백(W05-fix1)', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('표 둘이 있을 때 `＋ 표 추가` → 새 표가 화면 안, 다른 표와 겹치지 않는 자리에 생긴다', async () => {
    const doc = docWithTables(2);
    const before = selectCanvasNodes(doc).map(({ id }) => id);
    const screen = await render(<Editor doc={doc} />);
    await expect.element(screen.getByText('표1').first()).toBeVisible();

    await addTable(screen);

    await expectShownApart(screen.container, doc, newTableId(doc, before));
  });

  it('화면을 표들에서 밀어 둔 상태에서도 추가한 새 표가 보인다', async () => {
    const doc = docWithTables(2);
    const before = selectCanvasNodes(doc).map(({ id }) => id);
    const screen = await render(<Editor doc={doc} />);
    await expect.element(screen.getByText('표1').first()).toBeVisible();
    const pane = screen.container.querySelector('.react-flow__pane');
    for (let time = 0; time < PAN_TIMES; time += 1) {
      pane?.dispatchEvent(
        new WheelEvent('wheel', {
          deltaX: PAN_DELTA,
          deltaY: PAN_DELTA,
          bubbles: true,
          cancelable: true,
        }),
      );
    }
    await vi.waitFor(() =>
      expect(screen.container.querySelector('.react-flow__node')).toBeNull(),
    );

    await addTable(screen);

    await expectShownApart(screen.container, doc, newTableId(doc, before));
  });

  it('`＋ 표 추가`를 세 번 해도 표가 겹치지 않는다', async () => {
    const doc = docWithTables(1);
    const screen = await render(<Editor doc={doc} />);
    await expect.element(screen.getByText('표1').first()).toBeVisible();
    for (let time = 0; time < ADD_TIMES; time += 1) {
      const before = selectCanvasNodes(doc).map(({ id }) => id);
      await addTable(screen);
      await expectShownApart(screen.container, doc, newTableId(doc, before));
    }
  });

  it('`전체 보기` 뒤 모든 표가 둘레 여백을 두고 화면 안에 있다', async () => {
    const doc = docWithTables(3);
    const screen = await render(<Editor doc={doc} />);
    await expect
      .element(screen.getByText('표 3 · 표 관계 0 · 행 관계 0'))
      .toBeVisible();
    await screen.getByRole('button', { name: '전체 보기' }).click();
    const root = screen.container;
    await vi.waitFor(() => {
      const canvas = canvasOf(root);
      for (const { id } of selectCanvasNodes(doc)) {
        expect(within(canvas, nodeRect(root, id), PANEL_INSET)).toBe(true);
      }
    });
  });

  it('왼쪽 아래 개수 · 오른쪽 아래 확대 조절이 가장자리에서 16px 떨어져 있다', async () => {
    const screen = await render(<Editor doc={docWithTables(1)} />);
    const count = screen.getByText('표 1 · 표 관계 0 · 행 관계 0');
    await expect.element(count).toBeVisible();
    const canvas = canvasOf(screen.container);
    const countRect = count.element().getBoundingClientRect();
    const zoom = screen
      .getByRole('button', { name: '전체 보기' })
      .element()
      .closest('.react-flow__panel');
    const zoomRect = zoom?.getBoundingClientRect();

    expect(countRect.left - canvas.left).toBe(PANEL_INSET);
    expect(canvas.bottom - countRect.bottom).toBe(PANEL_INSET);
    expect(zoomRect && canvas.right - zoomRect.right).toBe(PANEL_INSET);
    expect(zoomRect && canvas.bottom - zoomRect.bottom).toBe(PANEL_INSET);
  });

  it('빈 문서 카드(C23)는 점선 테두리 · 폭 360', async () => {
    const screen = await render(<Editor doc={docWithTables(0)} />);
    const card = screen.getByRole('region', { name: '빈 정책 정의표' });
    await expect.element(card).toBeVisible();
    const style = getComputedStyle(card.element());
    expect(style.borderStyle).toBe('dashed');
    expect(card.element().getBoundingClientRect().width).toBe(EMPTY_CARD_WIDTH);
  });
});

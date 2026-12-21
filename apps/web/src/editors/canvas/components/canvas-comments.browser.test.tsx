import { insertItem, setCanvasRect } from '@polaris/doc-model';
import { beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import {
  Canvas,
  COMMENT_PIN_TEST_ID,
  COMMENT_TOOL_OVERLAY_TEST_ID,
} from '@/editors/canvas';
import { LONG_PRESS_MS } from '@/editors/canvas/hooks/use-long-press-drag';
import {
  CommentHarness,
  commentHarness,
  HARNESS_PANEL,
  pinAt,
  resetCommentHarness,
} from '@/editors/canvas/testing/comment-harness';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1024, height: 900 };
const BOX = { width: 800, height: 400 };
const CARD = { width: 240, height: 120 };
const MOVE = { x: 80, y: 40 };
/** 핀 가운데와 기대 자리의 오차(px) */
const PIN_TOLERANCE = 2;
const HALF = 2;

const renderCard = () => (
  <div className="rounded-card border border-border bg-surface" style={CARD}>
    카드
  </div>
);

function place(doc: Y.Doc, id: string, at: { x: number; y: number }) {
  doc.transact(() => {
    insertItem(doc, { id, fields: {} });
    setCanvasRect(doc, id, { ...at, ...CARD });
  });
}

function twoCards() {
  const doc = new Y.Doc();
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  place(doc, first, { x: 0, y: 0 });
  place(doc, second, { x: 400, y: 0 });
  return { doc, first, second };
}

async function openCanvas(doc: Y.Doc) {
  const screen = await render(
    <CommentHarness>
      <div style={BOX}>
        <Canvas doc={doc} renderNode={renderCard} />
      </div>
    </CommentHarness>,
  );
  await expect
    .poll(() => document.querySelectorAll('.react-flow__node').length)
    .toBe(2);
  return screen;
}

function nodeBox(id: string): DOMRect {
  const node = document.querySelector(`.react-flow__node[data-id="${id}"]`);
  if (!node) {
    throw new Error(`노드 ${id}가 없다`);
  }
  return node.getBoundingClientRect();
}

function pinCenter(): { x: number; y: number } {
  const pin = document.querySelector(`[data-testid="${COMMENT_PIN_TEST_ID}"]`);
  if (!pin) {
    throw new Error('핀이 없다');
  }
  const box = pin.getBoundingClientRect();
  return { x: box.left + box.width / HALF, y: box.top + box.height / HALF };
}

/** 노드 안 상대 자리(0 ~ 1)의 화면 좌표 */
function inside(id: string, ratio: { x: number; y: number }) {
  const box = nodeBox(id);
  return {
    x: box.left + box.width * ratio.x,
    y: box.top + box.height * ratio.y,
  };
}

/** 핀 가운데가 그 노드의 상대 자리에 있다(노드가 움직이는 동안에도 매번 새로 잰다) */
async function expectPinOn(id: string, ratio: { x: number; y: number }) {
  const gap = () => {
    const pin = pinCenter();
    const at = inside(id, ratio);
    return Math.max(Math.abs(pin.x - at.x), Math.abs(pin.y - at.y));
  };
  await expect.poll(gap).toBeLessThanOrEqual(PIN_TOLERANCE);
}

/** 댓글 도구로 노드의 상대 자리를 누른다 */
async function commentAt(id: string, ratio: { x: number; y: number }) {
  await userEvent.keyboard('c');
  const overlay = document.querySelector<HTMLElement>(
    `[data-testid="${COMMENT_TOOL_OVERLAY_TEST_ID}"]`,
  );
  if (!overlay) {
    throw new Error('댓글 도구 덮개가 없다');
  }
  const at = inside(id, ratio);
  const rect = overlay.getBoundingClientRect();
  await userEvent.click(overlay, {
    position: { x: at.x - rect.left, y: at.y - rect.top },
  });
}

beforeEach(() => {
  resetCommentHarness();
});

describe('캔버스 댓글 층 (CM-1b · CM+1)', () => {
  useViewport(VIEWPORT);

  it('C로 댓글 도구를 켜고 요소를 누르면 그 요소 · 상대 자리에 창이 열리고 도구가 꺼진다', async () => {
    const { doc, second } = twoCards();
    const screen = await openCanvas(doc);
    await commentAt(second, { x: 0.25, y: 0.5 });

    const [spot] = commentHarness.opened;
    expect(spot?.itemKey).toBe(second);
    expect(spot?.x).toBeCloseTo(0.25, 1);
    expect(spot?.y).toBeCloseTo(0.5, 1);
    expect(spot?.threadId).toBeNull();
    await expect
      .element(screen.getByRole('dialog', { name: HARNESS_PANEL }))
      .toBeVisible();
    await expect
      .element(screen.getByTestId(COMMENT_TOOL_OVERLAY_TEST_ID))
      .not.toBeInTheDocument();
  });

  it('핀은 요소를 옮기거나 키워도 같은 상대 자리를 따라가고, 요소를 지우면 숨는다', async () => {
    const { doc, first } = twoCards();
    const screen = await openCanvas(doc);
    commentHarness.setPins([
      pinAt({ itemKey: first, x: 0.5, y: 0.5, threadId: null }),
    ]);
    await expectPinOn(first, { x: 0.5, y: 0.5 });

    setCanvasRect(doc, first, {
      x: MOVE.x,
      y: MOVE.y,
      width: CARD.width * 2,
      height: CARD.height,
    });
    await expect.poll(() => nodeBox(first).width).toBeGreaterThan(CARD.width);
    await expectPinOn(first, { x: 0.5, y: 0.5 });

    doc.transact(
      () => doc.getMap('items').get(first) && doc.getMap('items').delete(first),
    );
    await expect
      .element(screen.getByTestId(COMMENT_PIN_TEST_ID))
      .not.toBeInTheDocument();
  });

  it('핀을 누르면 창, 길게 눌러 다른 요소로 끌어 놓으면 옮긴다', async () => {
    const { doc, first, second } = twoCards();
    const screen = await openCanvas(doc);
    const pin = pinAt({ itemKey: first, x: 0.5, y: 0.5, threadId: null });
    commentHarness.setPins([pin]);
    const button = screen.getByTestId(COMMENT_PIN_TEST_ID);
    await button.click();
    expect(commentHarness.opened.at(-1)?.threadId).toBe(pin.threadId);

    const from = pinCenter();
    const to = inside(second, { x: 0.75, y: 0.25 });
    const element = button.element();
    const pointer = { pointerId: 1, bubbles: true, button: 0 };
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        ...pointer,
        clientX: from.x,
        clientY: from.y,
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, LONG_PRESS_MS + 100));
    element.dispatchEvent(
      new PointerEvent('pointermove', {
        ...pointer,
        clientX: to.x,
        clientY: to.y,
      }),
    );
    element.dispatchEvent(
      new PointerEvent('pointerup', {
        ...pointer,
        clientX: to.x,
        clientY: to.y,
      }),
    );

    await expect.poll(() => commentHarness.moved.length).toBe(1);
    const [moved] = commentHarness.moved;
    expect(moved?.threadId).toBe(pin.threadId);
    expect(moved?.spot.itemKey).toBe(second);
    expect(moved?.spot.x).toBeCloseTo(0.75, 1);
    expect(moved?.spot.y).toBeCloseTo(0.25, 1);
  });

  it('열린 창이 있거나 C를 누르고 있으면(반복) 댓글 도구를 바꾸지 않는다', async () => {
    const { doc } = twoCards();
    const screen = await openCanvas(doc);
    const dialog = document.createElement('dialog');
    document.body.append(dialog);
    dialog.show();
    await userEvent.keyboard('c');
    expect(screen.getByTestId(COMMENT_TOOL_OVERLAY_TEST_ID).query()).toBeNull();
    dialog.remove();

    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        code: 'KeyC',
        key: 'c',
        repeat: true,
        bubbles: true,
      }),
    );
    expect(screen.getByTestId(COMMENT_TOOL_OVERLAY_TEST_ID).query()).toBeNull();
    await userEvent.keyboard('c');
    await expect
      .element(screen.getByTestId(COMMENT_TOOL_OVERLAY_TEST_ID))
      .toBeVisible();
  });
});

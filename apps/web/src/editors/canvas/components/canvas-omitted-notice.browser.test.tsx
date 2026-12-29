import { insertItem, setCanvasRect } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { Canvas, LOD_ZOOM, PERCENT } from '@/editors/canvas';
import { keepInCapture } from '@/editors/canvas/lib/capture-filter';
import { zoomPercent } from '@/editors/canvas/testing/zoom';
import { useViewport } from '@/shared/testing/viewport';

const VIEWPORT = { width: 1024, height: 900 };
const WIDE = { width: 800, height: 400 };
const NARROW = { width: 320, height: 400 };
const NOTICE = /내용을 생략했습니다/;
/** 전체 보기가 처음부터 생략 배율 아래가 되게 아주 멀리 둔다 */
const VERY_FAR = { x: 6000, y: 3000 };
const NEAR = { x: 300, y: 100 };
const MAX_CLICKS = 20;
const NOTICE_MS = 4000;
const TIMER_SLACK_MS = 2000;

function place(doc: Y.Doc, at: { x: number; y: number }): void {
  const id = crypto.randomUUID();
  doc.transact(() => {
    insertItem(doc, { id, fields: {} });
    setCanvasRect(doc, id, at);
  });
}

function twoCards(second: { x: number; y: number }): Y.Doc {
  const doc = new Y.Doc();
  place(doc, { x: 0, y: 0 });
  place(doc, second);
  return doc;
}

const renderCard = () => <div className="w-60 bg-surface p-2">카드</div>;

async function open(doc: Y.Doc, size = WIDE) {
  const screen = await render(
    <div data-testid="f" style={size}>
      <Canvas doc={doc} renderNode={renderCard} />
    </div>,
  );
  const frame = screen.getByTestId('f');
  const zoom = () =>
    zoomPercent(frame.element().querySelector('output')) / PERCENT;
  const clickUntil = async (name: '축소' | '확대', done: () => boolean) => {
    for (let click = 0; click < MAX_CLICKS && !done(); click += 1) {
      const before = zoom();
      await frame.getByRole('button', { name }).click();
      await vi.waitFor(() => expect(zoom()).not.toBe(before));
    }
    expect(done()).toBe(true);
  };
  return {
    frame,
    notice: frame.getByRole('status').filter({ hasText: NOTICE }),
    zoom,
    zoomOut: () => clickUntil('축소', () => zoom() < LOD_ZOOM),
    zoomIn: () => clickUntil('확대', () => zoom() > LOD_ZOOM),
  };
}

describe('축소해서 내용이 생략됐다는 안내', () => {
  useViewport(VIEWPORT);

  it('처음부터 축소된 캔버스에서 뜨고, 확대하면 사라지고, 다시 축소하면 다시 뜬다', async () => {
    const { notice, zoomIn, zoomOut } = await open(twoCards(VERY_FAR));
    await expect.element(notice).toBeVisible();
    await zoomIn();
    await expect.element(notice).not.toBeInTheDocument();
    await zoomOut();
    await expect.element(notice).toBeVisible();
  });

  it('내용이 보이는 배율에서는 뜨지 않는다', async () => {
    const { frame, notice } = await open(twoCards(NEAR));
    await expect
      .element(frame.getByTestId('canvas-node').first())
      .toBeVisible();
    expect(notice.elements()).toHaveLength(0);
  });

  it('직접 닫으면 다시 축소해도 뜨지 않는다', async () => {
    const { frame, notice, zoomIn } = await open(twoCards(VERY_FAR));
    await notice.getByRole('button', { name: '닫기' }).click();
    await expect.element(notice).not.toBeInTheDocument();
    await zoomIn();
    await frame.getByRole('button', { name: '맞춤' }).click();
    await expect
      .element(frame.getByTestId('canvas-simple-node').first())
      .toBeVisible();
    expect(notice.elements()).toHaveLength(0);
  });

  it('시간이 지나면 사라지고, 축소된 채 배율만 바뀌면 다시 뜨지 않는다', async () => {
    const { frame, notice, zoom } = await open(twoCards(VERY_FAR));
    await expect.element(notice).toBeVisible();
    await expect
      .element(notice, { timeout: NOTICE_MS + TIMER_SLACK_MS })
      .not.toBeInTheDocument();
    const before = zoom();
    await frame.getByRole('button', { name: '축소' }).click();
    await vi.waitFor(() => expect(zoom()).toBeLessThan(before));
    expect(notice.elements()).toHaveLength(0);
  });

  it('노드가 없으면 축소해도 뜨지 않는다', async () => {
    const { notice, zoomOut } = await open(new Y.Doc());
    await zoomOut();
    expect(notice.elements()).toHaveLength(0);
  });

  it('닫기 버튼 말고는 캔버스 조작을 막지 않고, 그림으로 담을 때 빠진다', async () => {
    const { frame, notice } = await open(twoCards(VERY_FAR));
    await expect.element(notice).toBeVisible();
    const toast = notice.element();
    const box = toast.getBoundingClientRect();
    const under = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    expect(toast.contains(under)).toBe(false);
    expect(frame.element().contains(under)).toBe(true);
    expect(keepInCapture(toast.parentElement!)).toBe(false);
  });

  it('좁은 캔버스에서는 줄을 바꿔 글자가 넘치지 않는다', async () => {
    const { frame, notice } = await open(twoCards(VERY_FAR), NARROW);
    await expect.element(notice).toBeVisible();
    const toast = notice.element();
    const box = toast.getBoundingClientRect();
    const canvas = frame.element().getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(canvas.left);
    expect(box.right).toBeLessThanOrEqual(canvas.right);
    expect(toast.scrollWidth).toBeLessThanOrEqual(toast.clientWidth);
    expect(toast.scrollHeight).toBeLessThanOrEqual(toast.clientHeight);
  });
});

import { expect } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import { zoomPercent } from '@/editors/canvas/testing/zoom';

export interface ScreenPoint {
  x: number;
  y: number;
}

const PANE = '.react-flow__pane';
const PANE_CURSOR_LAYER = '::before';
const AUTO = 'auto';
const MAX_ZOOM_OUT_CLICKS = 12;
const HALF = 2;

export function centerOf(element: Element): ScreenPoint {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / HALF, y: box.y + box.height / HALF };
}

export function hitAt({ x, y }: ScreenPoint): Element {
  const target = document.elementFromPoint(x, y);
  if (!target) {
    throw new Error(`(${x}, ${y})에 요소가 없다`);
  }
  return target;
}

export function cursorAt(point: ScreenPoint): string {
  const target = hitAt(point);
  const own = getComputedStyle(target).cursor;
  if (own === AUTO && target.matches(PANE)) {
    return getComputedStyle(target, PANE_CURSOR_LAYER).cursor;
  }
  return own;
}

export const cursorOver = (element: Element): string =>
  cursorAt(centerOf(element));

export async function moveTo(pane: Locator, point: ScreenPoint): Promise<void> {
  const box = pane.element().getBoundingClientRect();
  await pane.hover({
    position: { x: point.x - box.x, y: point.y - box.y },
    force: true,
  });
}

export async function dragBetween(
  pane: Locator,
  from: ScreenPoint,
  to: ScreenPoint,
  steps: number,
): Promise<void> {
  const box = pane.element().getBoundingClientRect();
  await userEvent.dragAndDrop(pane, pane, {
    sourcePosition: { x: from.x - box.x, y: from.y - box.y },
    targetPosition: { x: to.x - box.x, y: to.y - box.y },
    steps,
    force: true,
  });
}

export async function zoomOutTo(percent: number): Promise<void> {
  const output = page.getByRole('status', { name: '확대 비율' });
  const zoomOut = page.getByRole('button', { name: '축소' });
  for (
    let clicks = 0;
    clicks < MAX_ZOOM_OUT_CLICKS && zoomPercent(output.element()) > percent;
    clicks += 1
  ) {
    const before = zoomPercent(output.element());
    await zoomOut.click();
    await expect.poll(() => zoomPercent(output.element())).toBeLessThan(before);
  }
  expect(zoomPercent(output.element())).toBeLessThanOrEqual(percent);
}

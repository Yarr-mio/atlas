import { drawRects, type DesignCanvas, type Rect } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';

const MOD = 'ControlOrMeta';
const CENTER_TOLERANCE = 1;

const left = (r: Rect) => r.x;
const right = (r: Rect) => r.x + r.width;
const top = (r: Rect) => r.y;
const bottom = (r: Rect) => r.y + r.height;
const centerX = (r: Rect) => r.x + r.width / 2;
const centerY = (r: Rect) => r.y + r.height / 2;

async function spread(
  canvas: DesignCanvas,
  ids: readonly string[],
  edge: (r: Rect) => number,
): Promise<number> {
  const values = (await Promise.all(ids.map((id) => canvas.box(id)))).map(edge);
  return Math.max(...values) - Math.min(...values);
}

/** 한 축으로 늘어놓았을 때 이웃 사이 간격이 모두 같은지(픽셀 반올림 1px 허용) */
const Axis = {
  X: { at: 'x', size: 'width', label: '가로' },
  Y: { at: 'y', size: 'height', label: '세로' },
} as const;
type Axis = (typeof Axis)[keyof typeof Axis];

async function gapSpread(
  canvas: DesignCanvas,
  ids: readonly string[],
  { at, size }: Axis,
): Promise<number> {
  const boxes = (await Promise.all(ids.map((id) => canvas.box(id)))).sort(
    (p, q) => p[at] - q[at],
  );
  const gaps = boxes
    .slice(1)
    .map((box, i) => box[at] - (boxes[i]![at] + boxes[i]![size]));
  return Math.max(...gaps) - Math.min(...gaps);
}

test.describe('정렬 · 간격 단축키 (CV-24)', () => {
  const cases = [
    ['Alt+A', '왼쪽', left],
    ['Alt+D', '오른쪽', right],
    ['Alt+W', '위쪽', top],
    ['Alt+S', '아래쪽', bottom],
    ['Alt+H', '가로 가운데', centerX],
    ['Alt+V', '세로 가운데', centerY],
  ] as const;
  for (const [key, label, edge] of cases) {
    test(`${key}: ${label} 정렬`, async ({ canvas }) => {
      const ids = await drawRects(canvas);
      await canvas.press(`${MOD}+A`);
      expect(await spread(canvas, ids, edge)).toBeGreaterThan(CENTER_TOLERANCE);
      await canvas.press(key);
      await expect
        .poll(() => spread(canvas, ids, edge))
        .toBeLessThanOrEqual(CENTER_TOLERANCE);
    });
  }

  for (const [key, axis] of [
    ['Alt+Shift+H', Axis.X],
    ['Alt+Shift+V', Axis.Y],
  ] as const) {
    test(`${key}: ${axis.label} 간격 균등`, async ({ canvas }) => {
      const ids = await drawRects(canvas);
      await canvas.press(`${MOD}+A`);
      await canvas.press(key);
      await expect
        .poll(() => gapSpread(canvas, ids, axis))
        .toBeLessThanOrEqual(CENTER_TOLERANCE);
    });
  }
});

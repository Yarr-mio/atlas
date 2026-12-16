import { drawRects } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';

const MOD = 'ControlOrMeta';

test.describe('묶기 · 겹침 순서 단축키 (CV-22 · CV-23)', () => {
  test('⌘G는 그룹으로 묶고 ⌘⇧G는 묶음을 푼다', async ({ canvas }) => {
    const [a, b] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.pick(b!, true);
    await canvas.press(`${MOD}+G`);
    await expect(canvas.rows).toHaveCount(4);
    await expect(canvas.rows.filter({ hasText: '그룹' })).toHaveCount(1);
    await canvas.press(`${MOD}+Shift+G`);
    await expect(canvas.rows).toHaveCount(3);
    await expect(canvas.rows.filter({ hasText: '그룹' })).toHaveCount(0);
    await expect(canvas.selectedRows()).toHaveCount(2);
  });

  test('⌘⌥G는 프레임으로 묶는다', async ({ canvas }) => {
    const [a, b] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.pick(b!, true);
    await canvas.press(`${MOD}+Alt+G`);
    await expect(canvas.rows).toHaveCount(4);
    const frame = canvas.rows.filter({ hasText: '프레임' });
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('aria-expanded', 'true');
  });

  test('Shift+A는 고른 것을 가로로 나란히 놓는다', async ({ canvas }) => {
    const ids = await drawRects(canvas);
    await canvas.press(`${MOD}+A`);
    await canvas.press('Shift+A');
    await expect
      .poll(async () => {
        const boxes = await Promise.all(ids.map((id) => canvas.box(id)));
        const byX = [...boxes].sort((p, q) => p.x - q.x);
        const tops = new Set(byX.map((box) => box.y));
        const gaps = new Set(
          byX.slice(1).map((box, i) => box.x - (byX[i]!.x + byX[i]!.width)),
        );
        return { tops: tops.size, gaps: gaps.size };
      })
      .toEqual({ tops: 1, gaps: 1 });
  });

  test('] 맨 앞 · [ 맨 뒤 · ⌘] 앞으로 · ⌘[ 뒤로 (레이어 열 위 행 = 뒤)', async ({
    canvas,
  }) => {
    const [a, b, c] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.press(']');
    await expect.poll(() => canvas.layerIds()).toEqual([b, c, a]);
    await canvas.press('[');
    await expect.poll(() => canvas.layerIds()).toEqual([a, b, c]);
    await canvas.press(`${MOD}+]`);
    await expect.poll(() => canvas.layerIds()).toEqual([b, a, c]);
    await canvas.press(`${MOD}+[`);
    await expect.poll(() => canvas.layerIds()).toEqual([a, b, c]);
  });
});

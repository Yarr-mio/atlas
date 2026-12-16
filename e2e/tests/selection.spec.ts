import { addText, drawRects } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';

const MOD = 'ControlOrMeta';
const SMALL_STEP = 1;
const BIG_STEP = 10;

test.describe('고르기 단축키 (CV-11 · CV-12)', () => {
  test('⌘A는 같은 단계 전체를 고르고 Esc는 선택을 푼다', async ({ canvas }) => {
    await drawRects(canvas);
    await expect(canvas.selectedRows()).toHaveCount(0);
    await canvas.press(`${MOD}+A`);
    await expect(canvas.selectedRows()).toHaveCount(3);
    await canvas.press('Escape');
    await expect(canvas.selectedRows()).toHaveCount(0);
  });

  test('방향키는 1px, Shift+방향키는 10px 옮기고 ⌘Z로 한 번씩 되돌린다', async ({
    canvas,
  }) => {
    const [id] = await drawRects(canvas);
    await canvas.pick(id!);
    const start = await canvas.box(id!);
    await canvas.press('ArrowRight');
    await canvas.press('ArrowDown');
    await expect
      .poll(() => canvas.box(id!))
      .toMatchObject({ x: start.x + SMALL_STEP, y: start.y + SMALL_STEP });
    await canvas.press('Shift+ArrowLeft');
    await canvas.press('Shift+ArrowUp');
    await expect
      .poll(() => canvas.box(id!))
      .toMatchObject({
        x: start.x + SMALL_STEP - BIG_STEP,
        y: start.y + SMALL_STEP - BIG_STEP,
      });
    for (let i = 0; i < 4; i += 1) {
      await canvas.press(`${MOD}+Z`);
    }
    await expect
      .poll(() => canvas.box(id!))
      .toMatchObject({ x: start.x, y: start.y });
    await canvas.press(`${MOD}+Shift+Z`);
    await expect
      .poll(() => canvas.box(id!))
      .toMatchObject({ x: start.x + SMALL_STEP, y: start.y });
  });

  test('Enter는 그룹 안 레이어를, Shift+Enter는 부모를 고른다', async ({
    canvas,
  }) => {
    const [a, b] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.pick(b!, true);
    await canvas.press(`${MOD}+G`);
    await expect(canvas.rows).toHaveCount(4);
    const group = canvas.rows.filter({ hasText: '그룹' });
    await expect(group).toHaveAttribute('aria-selected', 'true');
    await canvas.press('Enter');
    await expect(canvas.selectedRows()).toHaveCount(2);
    await expect(group).toHaveAttribute('aria-selected', 'false');
    await canvas.press('Shift+Enter');
    await expect(canvas.selectedRows()).toHaveCount(1);
    await expect(group).toHaveAttribute('aria-selected', 'true');
  });

  test('텍스트를 고르고 Enter를 누르면 바로 고친다 (CV-5)', async ({
    canvas,
  }) => {
    await addText(canvas, { x: 60, y: 100 }, '안녕');
    await canvas.press('Escape');
    const [id] = await canvas.layerIds();
    await canvas.pick(id!);
    await canvas.press('Enter');
    const field = canvas.page.getByRole('textbox', { name: '텍스트 내용' });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('안녕');
  });

  test('⌘+클릭은 그룹 안 레이어를 바로 집는다', async ({ canvas }) => {
    const [a, b] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.pick(b!, true);
    await canvas.press(`${MOD}+G`);
    await canvas.press('Escape');
    const box = await canvas.box(a!);
    await canvas.click(
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      [MOD],
    );
    await expect(canvas.selectedRows()).toHaveCount(1);
    await expect(canvas.selectedRows()).toHaveAttribute('data-layer-id', a!);
  });

  test('Option/Alt+끌기는 복제하며 옮긴다', async ({ canvas }) => {
    const [a] = await drawRects(canvas);
    const box = await canvas.box(a!);
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await canvas.page.keyboard.down('Alt');
    await canvas.drag(center, { x: center.x, y: center.y + 120 });
    await canvas.page.keyboard.up('Alt');
    await expect(canvas.rows).toHaveCount(4);
    await expect
      .poll(() => canvas.box(a!))
      .toMatchObject({ x: box.x, y: box.y });
  });
});

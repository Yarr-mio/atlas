import { drawRects } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';

const MOD = 'ControlOrMeta';

test.describe('편집 명령 단축키 (CV-21 · CV-25 · C-10)', () => {
  test('⌘C · ⌘V는 복사본을 붙이고 붙인 것을 고른다', async ({ canvas }) => {
    const [a] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.press(`${MOD}+C`);
    await canvas.press(`${MOD}+V`);
    await expect(canvas.rows).toHaveCount(4);
    await expect(canvas.selectedRows()).toHaveCount(1);
    await expect(canvas.selectedRows()).not.toHaveAttribute(
      'data-layer-id',
      a!,
    );
  });

  test('⌘X는 잘라내고 ⌘V로 다시 붙인다', async ({ canvas }) => {
    const [a] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.press(`${MOD}+X`);
    await expect(canvas.rows).toHaveCount(2);
    await canvas.press(`${MOD}+V`);
    await expect(canvas.rows).toHaveCount(3);
  });

  test('⌘D는 복제본을 만들고 고른다', async ({ canvas }) => {
    const [a] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.press(`${MOD}+D`);
    await expect(canvas.rows).toHaveCount(4);
    await expect(canvas.selectedRows()).toHaveCount(1);
    await expect(canvas.selectedRows()).not.toHaveAttribute(
      'data-layer-id',
      a!,
    );
  });

  test('Backspace · Delete는 고른 것을 지우고 ⌘Z · ⌘⇧Z로 되살리고 다시 지운다', async ({
    canvas,
  }) => {
    const [a, b] = await drawRects(canvas);
    await canvas.pick(a!);
    await canvas.press('Backspace');
    await expect(canvas.rows).toHaveCount(2);
    await canvas.pick(b!);
    await canvas.press('Delete');
    await expect(canvas.rows).toHaveCount(1);
    await canvas.press(`${MOD}+Z`);
    await expect(canvas.rows).toHaveCount(2);
    await canvas.press(`${MOD}+Shift+Z`);
    await expect(canvas.rows).toHaveCount(1);
  });

  for (const key of [`${MOD}+R`, 'F2']) {
    test(`${key.replace(MOD, '⌘')}는 고른 레이어 이름을 바꾼다`, async ({
      canvas,
    }) => {
      const [a] = await drawRects(canvas);
      await canvas.pick(a!);
      await canvas.press(key);
      const field = canvas.tree.getByRole('textbox', { name: '레이어 이름' });
      await expect(field).toBeFocused();
      await field.fill('저장 버튼');
      await field.press('Enter');
      await expect(canvas.rows.filter({ hasText: '저장 버튼' })).toHaveCount(1);
    });
  }
});

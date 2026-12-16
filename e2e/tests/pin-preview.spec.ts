import { addFrame } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';

test.describe('번호 핀 · 미리보기 단축키 (DS-2 · PV-3)', () => {
  test('N으로 요소를 누르면 그 요소에 번호 핀이 붙는다', async ({ canvas }) => {
    const { box } = await addFrame(canvas);
    const inside = { x: box.x + box.width / 4, y: box.y + box.height / 4 };
    await canvas.draw('r', {
      ...inside,
      width: box.width / 2,
      height: box.height / 8,
    });
    await canvas.press('n');
    await canvas.click({ x: inside.x + 10, y: inside.y + 10 });
    await expect(canvas.page.getByLabel(/화면 1 · 번호 핀 01/)).toBeVisible();
  });

  test('미리보기는 Esc로 닫힌다', async ({ canvas }) => {
    await addFrame(canvas);
    await canvas.page.getByRole('button', { name: '미리보기' }).click();
    const preview = canvas.page.getByLabel('화면 흐름 미리보기');
    await expect(preview).toBeVisible();
    await canvas.press('Escape');
    await expect(preview).toBeHidden();
  });
});

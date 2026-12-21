import { expect, test } from '@/support/fixtures.ts';

test.describe('도구 단축키 (CV-1)', () => {
  test('V · H · P · T · N · C는 그 도구를 고르고, Esc로 선택으로 돌아온다', async ({
    canvas,
  }) => {
    const pressed = canvas.pressedTool();
    for (const [key, label] of [
      ['h', '손'],
      ['p', '자유선'],
      ['t', '텍스트'],
      ['n', '번호 핀'],
      ['v', '선택'],
    ] as const) {
      await canvas.press(key);
      await expect(pressed).toHaveAccessibleName(label);
    }
    await canvas.press('c');
    await expect(pressed).toHaveAccessibleName('댓글');
    await canvas.press('Escape');
    await expect(pressed).toHaveAccessibleName('선택');
  });

  test('Space를 누르는 동안만 손 도구다', async ({ canvas }) => {
    const pressed = canvas.pressedTool();
    await canvas.page.keyboard.down('Space');
    await expect(pressed).toHaveAccessibleName('손');
    await canvas.page.keyboard.up('Space');
    await expect(pressed).toHaveAccessibleName('선택');
  });

  test('Esc는 고른 도구를 선택 도구로 되돌린다', async ({ canvas }) => {
    const pressed = canvas.pressedTool();
    await canvas.press('p');
    await expect(pressed).toHaveAccessibleName('자유선');
    await canvas.press('Escape');
    await expect(pressed).toHaveAccessibleName('선택');
  });

  test('F는 프레임 크기 목록을 열고, 고르면 프레임이 생긴다 (CV-2)', async ({
    canvas,
  }) => {
    await canvas.press('f');
    const menu = canvas.page.getByRole('menu', { name: '프레임 크기' });
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name: /모바일 · 390/ }).click();
    await expect(canvas.rows).toHaveCount(1);
    await expect(canvas.rows.first()).toContainText('프레임');
  });

  test('R · O · D · L · Shift+L · A · P로 끌어 그리면 그 종류의 레이어가 생긴다', async ({
    canvas,
  }) => {
    const cases = [
      ['r', '사각형'],
      ['o', '타원'],
      ['d', '마름모'],
      ['l', '직선'],
      ['Shift+L', '화살표'],
      ['a', '화살표'],
      ['p', '자유선'],
    ] as const;
    let y = 80;
    for (const [key, kind] of cases) {
      await canvas.draw(key, { x: 20, y, width: 120, height: 40 });
      await expect(canvas.selectedRows()).toContainText(kind);
      y += 60;
    }
  });
});

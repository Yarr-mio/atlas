import { drawRects } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';

const COPY_KEYS = /^복사 (⌘C|Ctrl\+C)$/;
const GROUP_KEYS = /^그룹으로 묶기 (⌘G|Ctrl\+G)$/;

test.describe('우클릭 메뉴 (CV-20)', () => {
  test('레이어 위 메뉴는 명령과 단축키를 함께 보이고, 누르면 그 명령을 한다', async ({
    canvas,
  }) => {
    const [a] = await drawRects(canvas);
    await canvas.pick(a!);
    const box = await canvas.box(a!);
    const o = await canvas.origin();
    await canvas.page.mouse.click(
      o.x + box.x + box.width / 2,
      o.y + box.y + box.height / 2,
      {
        button: 'right',
      },
    );
    const menu = canvas.page.getByRole('menu', { name: '편집 메뉴' });
    await expect(menu.getByRole('menuitem', { name: COPY_KEYS })).toBeVisible();
    await expect(
      menu.getByRole('menuitem', { name: GROUP_KEYS }),
    ).toBeVisible();
    await menu.getByRole('menuitem', { name: /^복제/ }).click();
    await expect(menu).toBeHidden();
    await expect(canvas.rows).toHaveCount(4);
  });

  test('빈 곳 메뉴는 여기에 붙여넣기 · 전체 선택이다', async ({ canvas }) => {
    await drawRects(canvas);
    const pane = (await canvas.pane.boundingBox())!;
    await canvas.page.mouse.click(pane.x + 20, pane.y + pane.height - 120, {
      button: 'right',
    });
    const menu = canvas.page.getByRole('menu', { name: '편집 메뉴' });
    await expect(menu.getByRole('menuitem')).toHaveText([
      '여기에 붙여넣기',
      /^전체 선택/,
    ]);
    await menu.getByRole('menuitem', { name: /^전체 선택/ }).click();
    await expect(canvas.selectedRows()).toHaveCount(3);
  });
});

import { drawRects } from '@/support/canvas.ts';
import { expect, test } from '@/support/fixtures.ts';

const CENTER_TOLERANCE = 2;

const percent = async (text: Promise<string | null>) =>
  Number((await text)?.replace('%', ''));

test.describe('보기 단축키 (CV-27 · CV-28)', () => {
  test('?는 단축키 표를 연다', async ({ canvas }) => {
    await canvas.press('Shift+Slash');
    const dialog = canvas.page.getByRole('dialog', { name: '단축키' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('region', { name: '보기' })).toBeVisible();
    await expect(dialog.getByRole('region', { name: '마우스' })).toBeVisible();
    const tools = dialog.getByRole('region', { name: '도구' });
    await expect(
      tools.getByRole('row', { name: /^화살표 (⇧L|Shift\+L) · A$/ }),
    ).toBeVisible();
    await expect(
      tools.getByRole('row', { name: /^손 H · Space/ }),
    ).toBeVisible();
    const picking = dialog.getByRole('region', { name: '고르기 · 옮기기' });
    await expect(
      picking.getByRole('row', { name: '안쪽 선택 Enter' }),
    ).toBeVisible();
    await expect(
      picking.getByRole('row', { name: /^부모 선택 (⇧|Shift\+)Enter$/ }),
    ).toBeVisible();
  });

  test('+ · Shift+= 확대, − 축소, 0 · Shift+0 100%', async ({ canvas }) => {
    const zoom = () => percent(canvas.zoom.textContent());
    await canvas.press('Equal');
    await expect.poll(zoom).toBeGreaterThan(100);
    await canvas.press('0');
    await expect(canvas.zoom).toHaveText('100%');
    await canvas.press('Shift+Equal');
    await expect.poll(zoom).toBeGreaterThan(100);
    await canvas.press('Shift+Digit0');
    await expect(canvas.zoom).toHaveText('100%');
    await canvas.press('Minus');
    await expect.poll(zoom).toBeLessThan(100);
  });

  test('Shift+1은 맞춤 버튼과 같은 전체 보기다', async ({ canvas }) => {
    await drawRects(canvas);
    await canvas.page.getByRole('button', { name: '맞춤' }).click();
    const fitted = await canvas.settledZoom();
    await canvas.press('Minus');
    await canvas.press('Minus');
    expect(await canvas.settledZoom()).not.toBe(fitted);
    await canvas.press('Shift+Digit1');
    await expect(canvas.zoom).toHaveText(fitted);
  });

  test('Shift+2는 고른 레이어를 화면 가운데에 맞춘다', async ({ canvas }) => {
    const [, b] = await drawRects(canvas);
    await canvas.pick(b!);
    await canvas.press('Shift+Digit2');
    const pane = (await canvas.pane.boundingBox())!;
    await expect
      .poll(async () => {
        const box = await canvas.box(b!);
        return Math.abs(box.x + box.width / 2 - pane.width / 2);
      })
      .toBeLessThanOrEqual(CENTER_TOLERANCE);
  });
});

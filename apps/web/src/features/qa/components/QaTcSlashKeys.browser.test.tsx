import { describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { qaTcApplyFormat } from '@/features/qa/lib/qa-tc-cell-format';
import { QaTcFormatId } from '@/features/qa/lib/qa-tc-slash';
import {
  composeText,
  openSlashPage,
  openSlashPanel,
  seedSlashCell,
  SLASH_TITLE,
} from '@/features/qa/testing/qa-tc-slash-page';

const IME_KEY_CODE = 229;
const ENTER_KEY_CODE = 13;

describe('TC / 메뉴 검색과 키보드', () => {
  it('한글은 조합 중에도 클릭 없이 바로 검색한다', async () => {
    const server = seedSlashCell();
    const { screen, cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/');
    await expect.element(menu).toBeVisible();
    await composeText('구');
    await composeText('굵');
    await expect.element(cell).toHaveValue('/굵');
    await expect.poll(() => menu.getByRole('option').elements().length).toBe(1);
    expect(server.cell()).toBe('/');
    await screen.getByRole('option', { name: '굵게' }).click();
    await expect.element(menu).not.toBeInTheDocument();
    await expect.poll(server.cell).toBe(qaTcApplyFormat(QaTcFormatId.bold));
  });

  it('/u를 입력하고 Enter를 누르면 URL 칸이 되고 포커스가 남는다', async () => {
    const server = seedSlashCell();
    const { cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/u');
    await expect
      .element(menu.getByRole('option', { selected: true }))
      .toHaveTextContent('URL');
    await userEvent.keyboard('{Enter}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect.poll(() => server.column().type).toBe('url');
    await expect.poll(server.cell).toBe('');
    await expect.element(cell).toHaveFocus();
  });

  it('방향키로 옮겨 Enter로 고른다', async () => {
    const server = seedSlashCell();
    const { cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/{ArrowUp}{ArrowUp}');
    await expect
      .element(menu.getByRole('option', { selected: true }))
      .toHaveTextContent('Date');
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => server.column().type).toBe('date');
  });

  it('일치하는 항목이 없으면 Enter는 값을 남기고 다음 칸으로 간다', async () => {
    const server = seedSlashCell();
    const { screen, cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/login{Enter}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('textbox', { name: '2행 테스트 항목' }))
      .toHaveFocus();
    await expect.poll(server.cell).toBe('/login');
  });

  it.each([
    { name: '일반 Enter가 이어서 오는', again: true },
    { name: '조합 Enter만 오는', again: false },
  ])(
    '$name 브라우저에서 한글 조합 중 Enter 한 번으로 적용한다',
    async (mode) => {
      const server = seedSlashCell();
      const { cell, menu } = await openSlashPage(server.id);
      await userEvent.click(cell);
      await userEvent.keyboard('/');
      await expect.element(menu).toBeVisible();
      await composeText('굵');
      await expect
        .poll(() => menu.getByRole('option').elements().length)
        .toBe(1);
      const field = document.activeElement!;
      const press = (type: string, keyCode: number) =>
        document.activeElement!.dispatchEvent(
          new KeyboardEvent(type, {
            key: 'Enter',
            keyCode,
            bubbles: true,
            cancelable: true,
          }),
        );
      press('keydown', IME_KEY_CODE);
      await cdp().send('Input.insertText', { text: '굵' });
      await expect.poll(server.cell).toBe('/굵');
      expect(document.activeElement).toBe(field);
      if (mode.again) {
        press('keydown', ENTER_KEY_CODE);
      }
      press('keyup', ENTER_KEY_CODE);
      await expect.element(menu).not.toBeInTheDocument();
      await expect.poll(server.cell).toBe(qaTcApplyFormat(QaTcFormatId.bold));
      await expect.element(cell).toHaveFocus();
    },
  );

  it('패널과 열 제목도 한글 조합 중에 바로 검색한다', async () => {
    const server = seedSlashCell();
    const { screen, menu } = await openSlashPanel(server.id);
    const options = () => menu.getByRole('option').elements().length;
    await userEvent.keyboard('/');
    await expect.element(menu).toBeVisible();
    await composeText('굵');
    await expect.poll(options).toBe(1);
    await userEvent.fill(
      screen.getByRole('textbox', { name: SLASH_TITLE }),
      '/',
    );
    await expect.poll(options).toBeGreaterThan(1);
    await composeText('텍');
    await expect.poll(options).toBe(1);
    await screen.getByRole('option', { name: '텍스트' }).click();
    await expect.element(menu).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('textbox', { name: SLASH_TITLE }))
      .toHaveValue('테스트 항목');
  });

  it('패널과 열 제목에서도 Enter로 적용한다', async () => {
    const server = seedSlashCell();
    const { screen, menu, panel } = await openSlashPanel(server.id);
    await userEvent.keyboard('/bold{Enter}');
    await expect.poll(server.cell).toBe(qaTcApplyFormat(QaTcFormatId.bold));
    await expect.element(panel).toBeVisible();
    await userEvent.fill(
      screen.getByRole('textbox', { name: SLASH_TITLE }),
      '/u',
    );
    await expect.element(menu).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => server.column().type).toBe('url');
    expect(server.column().title).toBe('테스트 항목');
  });
});

import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { qaTcApplyFormat } from '@/features/qa/lib/qa-tc-cell-format';
import { QaTcFormatId } from '@/features/qa/lib/qa-tc-slash';
import {
  openSlashPage,
  openSlashPanel,
  seedSlashCell,
  SLASH_TITLE,
} from '@/features/qa/testing/qa-tc-slash-page';

const OTHER_CELL = '1행 절차';
const FAR_CELL = '1행 기대 결과';

describe('TC / 메뉴 열기와 닫기', () => {
  it('고르지 않고 페이지를 벗어났다가 돌아오면 글자는 남고 메뉴는 열리지 않는다', async () => {
    const server = seedSlashCell();
    const first = await openSlashPage(server.id);
    await userEvent.click(first.cell);
    await userEvent.keyboard('/');
    await expect.element(first.menu).toBeVisible();
    await expect.poll(server.cell).toBe('/');
    await first.screen.unmount();

    const second = await openSlashPage(server.id);
    await expect.element(second.cell).toHaveValue('/');
    await expect.element(second.menu).not.toBeInTheDocument();
    await userEvent.click(second.cell);
    await expect.element(second.menu).not.toBeInTheDocument();
  });

  it('팀원이 입력한 /에는 메뉴가 열리지 않는다', async () => {
    const server = seedSlashCell();
    const { cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    server.write('/');
    await expect.element(cell).toHaveValue('/');
    await expect.element(menu).not.toBeInTheDocument();
  });

  it('다른 칸으로 옮기면 닫히고 남은 값은 지우지 않는다', async () => {
    const server = seedSlashCell();
    const { screen, cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/login');
    await expect.element(menu).toBeVisible();
    await userEvent.click(screen.getByRole('textbox', { name: OTHER_CELL }));
    await expect.element(menu).not.toBeInTheDocument();
    await expect.poll(server.cell).toBe('/login');
  });

  it('Esc로 닫고 다시 /를 입력하면 열린다', async () => {
    const server = seedSlashCell();
    const { cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/');
    await expect.element(menu).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect.poll(server.cell).toBe('/');
    await userEvent.keyboard('{Backspace}/');
    await expect.element(menu).toBeVisible();
  });

  it('남은 /가 있는 칸을 다시 편집하며 입력하면 열린다', async () => {
    const server = seedSlashCell('/');
    const { cell, menu } = await openSlashPage(server.id);
    await expect.element(cell).toHaveValue('/');
    await userEvent.dblClick(cell);
    await userEvent.keyboard('{Backspace}/');
    await expect.element(menu).toBeVisible();
  });

  it('이어서 입력해 검색하고 항목을 고르면 칸 종류가 바뀐다', async () => {
    const server = seedSlashCell();
    const { screen, cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/dat');
    await expect.element(cell).toHaveValue('/dat');
    await expect.poll(() => menu.getByRole('option').elements().length).toBe(1);
    await screen.getByRole('option', { name: 'Date' }).click();
    await expect.element(menu).not.toBeInTheDocument();
    await expect.poll(() => server.column().type).toBe('date');
    await expect.poll(server.cell).toBe('');
  });

  it('메뉴의 묶음 제목을 눌러도 닫히지 않는다', async () => {
    const server = seedSlashCell();
    const { cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/');
    await userEvent.click(menu.getByText('칸 종류'));
    await expect.element(menu).toBeVisible();
    await expect.element(cell).toHaveFocus();
  });

  it('/를 지우고 이어서 입력해도 포커스가 남는다', async () => {
    const server = seedSlashCell();
    const { cell, menu } = await openSlashPage(server.id);
    await userEvent.click(cell);
    await userEvent.keyboard('/{Backspace}abc');
    await expect.element(menu).not.toBeInTheDocument();
    await expect.poll(server.cell).toBe('abc');
  });

  it('패널에서는 메뉴 하나만 열리고 Esc는 패널을 남긴 채 메뉴만 닫는다', async () => {
    const server = seedSlashCell();
    const { menu, panel } = await openSlashPanel(server.id);
    await userEvent.keyboard('/');
    await expect.poll(() => menu.elements().length).toBe(1);
    await userEvent.keyboard('{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect.element(panel).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(panel).not.toBeInTheDocument();
  });

  it('패널 칸을 벗어나면 닫히고 고르면 서식이 들어간다', async () => {
    const server = seedSlashCell();
    const { screen, menu, panel, field } = await openSlashPanel(server.id);
    await userEvent.keyboard('/');
    await expect.element(menu).toBeVisible();
    await userEvent.click(panel.getByRole('textbox', { name: '행 이름' }));
    await expect.element(menu).not.toBeInTheDocument();
    await userEvent.click(field);
    await userEvent.keyboard('{Backspace}/');
    await screen.getByRole('option', { name: '굵게' }).click();
    await expect.poll(server.cell).toBe(qaTcApplyFormat(QaTcFormatId.bold));
  });

  it('열 제목은 벗어나거나 Esc를 누르면 닫히고 고르면 칸 종류가 바뀐다', async () => {
    const server = seedSlashCell();
    const { screen, menu } = await openSlashPage(server.id);
    const title = screen.getByRole('textbox', { name: SLASH_TITLE });
    await userEvent.fill(title, '/');
    await expect.element(menu).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    await userEvent.keyboard('d');
    await expect.element(menu).toBeVisible();
    await userEvent.click(screen.getByRole('textbox', { name: FAR_CELL }));
    await expect.element(menu).not.toBeInTheDocument();
    await userEvent.fill(title, '/date');
    await screen.getByRole('option', { name: 'Date' }).click();
    await expect.poll(() => server.column().type).toBe('date');
  });
});

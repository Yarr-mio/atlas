import { MoreHorizontal, Trash2 } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { IconButton } from '@/ui/IconButton';
import { Menu, MenuItem, MenuSeparator } from '@/ui/Menu';
import { tokenColor } from '@/ui/testing/token-color';

function renderMenu(handlers: { onExport?: () => void } = {}) {
  return render(
    <Menu
      label="문서 메뉴"
      trigger={(props) => (
        <IconButton label="더 보기" icon={<MoreHorizontal />} {...props} />
      )}
    >
      <MenuItem onSelect={handlers.onExport ?? vi.fn()} shortcut="⌘E">
        Word로 내보내기
      </MenuItem>
      <MenuItem onSelect={vi.fn()} selected>
        버전
      </MenuItem>
      <MenuSeparator />
      <MenuItem onSelect={vi.fn()} tone="danger">
        삭제
      </MenuItem>
    </Menu>,
  );
}

describe('Menu', () => {
  it('트리거는 메뉴를 연다고 알리고, 열리면 첫 항목에 포커스한다', async () => {
    const screen = await renderMenu();
    const trigger = screen.getByRole('button', { name: '더 보기' });
    await expect.element(trigger).toHaveAttribute('aria-haspopup', 'menu');
    await trigger.click();
    await expect
      .element(screen.getByRole('menu', { name: '문서 메뉴' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('menuitem', { name: /Word로 내보내기/ }))
      .toHaveFocus();
  });

  it('화살표 키로 항목을 오가고 끝에서 돈다', async () => {
    const screen = await renderMenu();
    await screen.getByRole('button', { name: '더 보기' }).click();
    await userEvent.keyboard('{ArrowDown}');
    await expect
      .element(screen.getByRole('menuitemradio', { name: /버전/ }))
      .toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect
      .element(screen.getByRole('menuitem', { name: /Word로 내보내기/ }))
      .toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect
      .element(screen.getByRole('menuitem', { name: '삭제' }))
      .toHaveFocus();
  });

  it('항목을 고르면 onSelect가 불리고 메뉴가 닫힌다', async () => {
    const onExport = vi.fn();
    const screen = await renderMenu({ onExport });
    const trigger = screen.getByRole('button', { name: '더 보기' });
    await trigger.click();
    await userEvent.keyboard('{Enter}');
    expect(onExport).toHaveBeenCalledOnce();
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('선택된 항목은 checked · 강조 글자, 위험 항목은 danger 글자다', async () => {
    const screen = await renderMenu();
    await screen.getByRole('button', { name: '더 보기' }).click();
    const selected = screen.getByRole('menuitemradio', { name: /버전/ });
    await expect.element(selected).toHaveAttribute('aria-checked', 'true');
    expect(getComputedStyle(selected.element()).color).toBe(
      tokenColor('text-accent'),
    );
    const danger = screen.getByRole('menuitem', { name: '삭제' });
    expect(getComputedStyle(danger.element()).color).toBe(
      tokenColor('text-danger'),
    );
  });

  it('구분선을 보인다', async () => {
    const screen = await renderMenu();
    await screen.getByRole('button', { name: '더 보기' }).click();
    await expect.element(screen.getByRole('separator')).toBeInTheDocument();
  });

  it('항목 글자는 13이고 danger 항목은 아이콘도 빨강이다', async () => {
    const screen = await render(
      <Menu
        label="문서 메뉴"
        trigger={(props) => (
          <IconButton label="더 보기" icon={<MoreHorizontal />} {...props} />
        )}
      >
        <MenuItem onSelect={vi.fn()} tone="danger" icon={<Trash2 />}>
          삭제
        </MenuItem>
      </Menu>,
    );
    await screen.getByRole('button', { name: '더 보기' }).click();
    const item = screen.getByRole('menuitem', { name: '삭제' }).element();
    const icon = item.querySelector('svg');
    expect(getComputedStyle(item).fontSize).toBe('13px');
    expect(icon && getComputedStyle(icon).color).toBe(
      tokenColor('text-danger'),
    );
  });
});

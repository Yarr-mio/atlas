import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Select } from '@/ui/Select';
import { tokenColor } from '@/ui/testing/token-color';

const ROLES = [
  { value: 'admin', label: 'admin' },
  { value: 'member', label: 'member' },
  { value: 'viewer', label: 'viewer' },
] as const;

type Role = (typeof ROLES)[number]['value'];

function renderSelect(
  props: { onChange?: (value: Role) => void; disabled?: boolean } = {},
) {
  return render(
    <Select
      label="팀 역할"
      value="member"
      options={ROLES}
      onChange={props.onChange ?? vi.fn()}
      disabled={props.disabled}
    />,
  );
}

describe('Select', () => {
  it('라벨이 이름이고 현재 값을 보이며, 목록을 연다고 알린다', async () => {
    const screen = await renderSelect();
    const trigger = screen.getByRole('combobox', { name: '팀 역할' });
    await expect.element(trigger).toHaveTextContent('member');
    await expect.element(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('누르면 열리고 선택된 항목에 포커스, 고르면 onChange 후 닫힌다', async () => {
    const onChange = vi.fn();
    const screen = await renderSelect({ onChange });
    const trigger = screen.getByRole('combobox', { name: '팀 역할' });
    await trigger.click();
    await expect
      .element(screen.getByRole('listbox', { name: '팀 역할' }))
      .toBeVisible();
    const selected = screen.getByRole('option', { name: 'member' });
    await expect.element(selected).toHaveFocus();
    await expect.element(selected).toHaveAttribute('aria-selected', 'true');
    expect(getComputedStyle(selected.element()).color).toBe(
      tokenColor('text-accent'),
    );

    await screen.getByRole('option', { name: 'admin' }).click();
    expect(onChange).toHaveBeenCalledWith('admin');
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('키보드: ↓로 열고, 화살표로 오가고 끝에서 돌며, Enter로 고른다', async () => {
    const onChange = vi.fn();
    const screen = await renderSelect({ onChange });
    const trigger = screen.getByRole('combobox', { name: '팀 역할' });
    trigger.element().focus();
    await userEvent.keyboard('{ArrowDown}');
    await expect
      .element(screen.getByRole('option', { name: 'member' }))
      .toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect
      .element(screen.getByRole('option', { name: 'admin' }))
      .toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect
      .element(screen.getByRole('option', { name: 'viewer' }))
      .toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('viewer');
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('Escape는 고르지 않고 닫는다', async () => {
    const onChange = vi.fn();
    const screen = await renderSelect({ onChange });
    const trigger = screen.getByRole('combobox', { name: '팀 역할' });
    await trigger.click();
    await userEvent.keyboard('{ArrowDown}{Escape}');
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('비활성이면 열리지 않는다', async () => {
    const screen = await renderSelect({ disabled: true });
    const trigger = screen.getByRole('combobox', { name: '팀 역할' });
    await expect.element(trigger).toBeDisabled();
    await trigger.click({ force: true });
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(getComputedStyle(trigger.element()).color).toBe(
      tokenColor('text-disabled'),
    );
  });
});

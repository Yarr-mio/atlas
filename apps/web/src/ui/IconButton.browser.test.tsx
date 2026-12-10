import { Plus } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { IconButton } from '@/ui/IconButton';
import { tokenColor } from '@/ui/testing/token-color';

describe('IconButton', () => {
  it('label이 접근 가능한 이름이 된다', async () => {
    const onClick = vi.fn();
    const screen = await render(
      <IconButton label="추가" icon={<Plus />} onClick={onClick} />,
    );
    await screen.getByRole('button', { name: '추가' }).click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('크기는 sm 28 · md 36 정사각형', async () => {
    const screen = await render(
      <>
        <IconButton label="작게" size="sm" icon={<Plus />} />
        <IconButton label="중간" size="md" icon={<Plus />} />
      </>,
    );
    const sizes = ['작게', '중간'].map((name) => {
      const rect = screen
        .getByRole('button', { name })
        .element()
        .getBoundingClientRect();
      return [rect.width, rect.height];
    });
    expect(sizes).toEqual([
      [28, 28],
      [36, 36],
    ]);
  });

  it('기본 변형은 Secondary라 흰 배경 · 테두리다', async () => {
    const screen = await render(<IconButton label="추가" icon={<Plus />} />);
    const button = screen.getByRole('button', { name: '추가' });
    await userEvent.unhover(button);
    const style = getComputedStyle(button.element());
    expect(style.backgroundColor).toBe(tokenColor('surface'));
    expect(style.borderTopWidth).toBe('1px');
    expect(style.borderTopColor).toBe(tokenColor('border'));
  });

  it('selected면 눌린 상태 · 선택 배경이다', async () => {
    const screen = await render(
      <IconButton label="선택" variant="ghost" icon={<Plus />} selected />,
    );
    const button = screen.getByRole('button', { name: '선택' });
    await expect.element(button).toHaveAttribute('aria-pressed', 'true');
    expect(getComputedStyle(button.element()).backgroundColor).toBe(
      tokenColor('accent-subtle'),
    );
  });
});

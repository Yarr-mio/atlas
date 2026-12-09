import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { Avatar } from '@/ui/Avatar';

describe('Avatar', () => {
  it('이름의 첫 글자를 보이고 전체 이름을 접근 가능한 이름으로 둔다', async () => {
    const screen = await render(<Avatar name="강민석" />);
    const avatar = screen.getByRole('img', { name: '강민석' });
    await expect.element(avatar).toHaveTextContent('강');
  });

  it('영문 첫 글자는 대문자로 보인다', async () => {
    const screen = await render(<Avatar name=" min" />);
    await expect.element(screen.getByRole('img')).toHaveTextContent('M');
  });

  it.each([20, 24, 32] as const)('크기 %i', async (size) => {
    const screen = await render(<Avatar name="하늘" size={size} />);
    const rect = screen.getByRole('img').element().getBoundingClientRect();
    expect([rect.width, rect.height]).toEqual([size, size]);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { Button } from '@/ui/Button';
import { tokenColor } from '@/ui/testing/token-color';

describe('Button', () => {
  it('누르면 onClick이 불린다', async () => {
    const onClick = vi.fn();
    const screen = await render(<Button onClick={onClick}>저장</Button>);
    await screen.getByRole('button', { name: '저장' }).click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('Primary는 accent 배경 · 반전 글자다', async () => {
    const screen = await render(<Button>저장</Button>);
    const style = getComputedStyle(screen.getByRole('button').element());
    expect(style.backgroundColor).toBe(tokenColor('accent'));
    expect(style.color).toBe(tokenColor('text-inverse'));
  });

  it('Danger는 danger 배경이다', async () => {
    const screen = await render(<Button variant="danger">삭제</Button>);
    const style = getComputedStyle(screen.getByRole('button').element());
    expect(style.backgroundColor).toBe(tokenColor('danger'));
  });

  it('크기별 높이는 sm 28 · md 36 · lg 44', async () => {
    const screen = await render(
      <>
        <Button size="sm">작게</Button>
        <Button size="md">중간</Button>
        <Button size="lg">크게</Button>
      </>,
    );
    const heights = ['작게', '중간', '크게'].map(
      (name) =>
        screen.getByRole('button', { name }).element().getBoundingClientRect()
          .height,
    );
    expect(heights).toEqual([28, 36, 44]);
  });

  it('md 좌우 여백은 14다', async () => {
    const screen = await render(<Button size="md">중간</Button>);
    const style = getComputedStyle(screen.getByRole('button').element());
    expect([style.paddingLeft, style.paddingRight]).toEqual(['14px', '14px']);
  });

  it('비활성이면 누를 수 없고 흐린 글자다', async () => {
    const onClick = vi.fn();
    const screen = await render(
      <Button disabled onClick={onClick}>
        저장
      </Button>,
    );
    const button = screen.getByRole('button');
    await expect.element(button).toBeDisabled();
    expect(getComputedStyle(button.element()).color).toBe(
      tokenColor('text-disabled'),
    );
  });

  it('기본 type은 button이라 폼을 제출하지 않는다', async () => {
    const screen = await render(<Button>저장</Button>);
    await expect
      .element(screen.getByRole('button'))
      .toHaveAttribute('type', 'button');
  });
});

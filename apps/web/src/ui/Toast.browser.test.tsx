import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { tokenColor } from '@/ui/testing/token-color';
import { Toast } from '@/ui/Toast';

describe('Toast', () => {
  it('기본 톤은 status 역할 · 반전 배경이다', async () => {
    const screen = await render(<Toast>휴지통으로 이동했습니다</Toast>);
    const toast = screen.getByRole('status');
    await expect.element(toast).toHaveTextContent('휴지통으로 이동했습니다');
    expect(getComputedStyle(toast.element()).backgroundColor).toBe(
      tokenColor('surface-inverse'),
    );
  });

  it('danger 톤은 alert 역할이라 바로 읽힌다', async () => {
    const screen = await render(<Toast tone="danger">저장 실패</Toast>);
    await expect.element(screen.getByRole('alert')).toBeVisible();
  });

  it('동작 버튼을 누르면 onAction이 불린다', async () => {
    const onAction = vi.fn();
    const screen = await render(
      <Toast action={{ label: '되돌리기', onAction }}>이동했습니다</Toast>,
    );
    await screen.getByRole('button', { name: '되돌리기' }).click();
    expect(onAction).toHaveBeenCalledOnce();
  });
});

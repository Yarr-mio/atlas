import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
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

  it('onDismiss가 있으면 닫기 버튼으로 닫는다', async () => {
    const onDismiss = vi.fn();
    const screen = await render(
      <Toast tone="danger" onDismiss={onDismiss}>
        연결이 끊겼습니다
      </Toast>,
    );
    await screen.getByRole('button', { name: '닫기' }).click();
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('동작 버튼을 누르면 onAction이 불린다', async () => {
    const onAction = vi.fn();
    const screen = await render(
      <Toast action={{ label: '되돌리기', onAction }}>이동했습니다</Toast>,
    );
    await screen.getByRole('button', { name: '되돌리기' }).click();
    expect(onAction).toHaveBeenCalledOnce();
  });

  it('글자는 13 · 동작 링크는 accent-inverse 색 · 간격 12다', async () => {
    const screen = await render(
      <Toast action={{ label: '되돌리기', onAction: vi.fn() }}>
        이동했습니다
      </Toast>,
    );
    const toast = getComputedStyle(screen.getByRole('status').element());
    const action = getComputedStyle(
      screen.getByRole('button', { name: '되돌리기' }).element(),
    );
    expect(toast.fontSize).toBe('13px');
    expect(toast.columnGap).toBe('12px');
    expect(action.color).toBe(tokenColor('text-accent-inverse'));
    expect(action.marginLeft).toBe('0px');
  });

  it('동작 버튼 포커스 링은 어두운 바탕에서 보이는 focus 테두리 색이다', async () => {
    const screen = await render(
      <Toast action={{ label: '되돌리기', onAction: vi.fn() }}>
        이동했습니다
      </Toast>,
    );
    await userEvent.tab();
    const action = screen.getByRole('button', { name: '되돌리기' });
    await expect.element(action).toHaveFocus();
    expect(getComputedStyle(action.element()).boxShadow).toContain(
      tokenColor('border-focus'),
    );
  });
});

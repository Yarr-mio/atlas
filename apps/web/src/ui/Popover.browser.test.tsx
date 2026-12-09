import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button } from '@/ui/Button';
import { Popover } from '@/ui/Popover';

function renderPopover() {
  return render(
    <Popover
      role="dialog"
      label="필터"
      trigger={(props) => <Button {...props}>필터</Button>}
    >
      {(close) => (
        <>
          <p>필터 내용</p>
          <Button onClick={close}>적용</Button>
        </>
      )}
    </Popover>,
  );
}

describe('Popover', () => {
  it('트리거를 누르면 열리고 aria-expanded가 바뀐다', async () => {
    const screen = await renderPopover();
    const trigger = screen.getByRole('button', { name: '필터' });
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
    await trigger.click();
    await expect.element(screen.getByText('필터 내용')).toBeVisible();
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('트리거 바로 아래에 붙는다', async () => {
    const screen = await renderPopover();
    const trigger = screen.getByRole('button', { name: '필터' });
    await trigger.click();
    const panel = screen.getByRole('dialog', { name: '필터' });
    await expect.element(panel).toBeVisible();
    const triggerRect = trigger.element().getBoundingClientRect();
    const panelRect = panel.element().getBoundingClientRect();
    expect(panelRect.top).toBeGreaterThanOrEqual(triggerRect.bottom);
    expect(panelRect.left).toBe(triggerRect.left);
  });

  it('Esc로 닫힌다', async () => {
    const screen = await renderPopover();
    await screen.getByRole('button', { name: '필터' }).click();
    await expect.element(screen.getByText('필터 내용')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByText('필터 내용')).not.toBeVisible();
  });

  it('내용에서 close를 부르면 닫힌다', async () => {
    const screen = await renderPopover();
    await screen.getByRole('button', { name: '필터' }).click();
    await screen.getByRole('button', { name: '적용' }).click();
    await expect.element(screen.getByText('필터 내용')).not.toBeVisible();
  });
});

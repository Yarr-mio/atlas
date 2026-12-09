import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';

function DialogHarness({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    onClose?.();
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}>열기</Button>
      <Dialog
        open={open}
        onClose={close}
        title="팀 초대"
        description="초대 메일을 보냅니다"
        footer={<Button onClick={close}>확인</Button>}
      >
        본문
      </Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('열리면 제목 · 설명이 붙은 모달 대화상자다', async () => {
    const screen = await render(<DialogHarness />);
    await screen.getByRole('button', { name: '열기' }).click();
    const dialog = screen.getByRole('dialog', { name: '팀 초대' });
    await expect.element(dialog).toBeVisible();
    await expect
      .element(dialog)
      .toHaveAccessibleDescription('초대 메일을 보냅니다');
    expect((dialog.element() as HTMLDialogElement).matches(':modal')).toBe(
      true,
    );
  });

  it('닫기 버튼으로 닫힌다', async () => {
    const onClose = vi.fn();
    const screen = await render(<DialogHarness onClose={onClose} />);
    await screen.getByRole('button', { name: '열기' }).click();
    await screen.getByRole('button', { name: '닫기' }).click();
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it('닫기 아이콘은 20이다', async () => {
    const screen = await render(<DialogHarness />);
    await screen.getByRole('button', { name: '열기' }).click();
    const icon = screen
      .getByRole('button', { name: '닫기' })
      .element()
      .querySelector('svg');
    const rect = icon?.getBoundingClientRect();
    expect([rect?.width, rect?.height]).toEqual([20, 20]);
  });

  it('Esc로 닫히면 onClose가 불린다', async () => {
    const onClose = vi.fn();
    const screen = await render(<DialogHarness onClose={onClose} />);
    await screen.getByRole('button', { name: '열기' }).click();
    await expect.element(screen.getByRole('dialog')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it('바닥 동작 버튼을 보인다', async () => {
    const screen = await render(<DialogHarness />);
    await screen.getByRole('button', { name: '열기' }).click();
    await expect
      .element(screen.getByRole('button', { name: '확인' }))
      .toBeVisible();
  });
});

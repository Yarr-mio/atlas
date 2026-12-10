import type { InvitePreview } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { EmailMismatchCard, InviteCard } from '@/features/invite/InviteCards';

const INVITE: InvitePreview = {
  workspaceName: 'Polaris 팀',
  workspaceSlug: 'polaris',
  inviterName: '민석',
  role: 'member',
  email: 'jieun@example.com',
};

describe('A03 초대 수락', () => {
  it('팀 이름 · 초대한 사람 · 역할을 보여 주고 수락 · 거절한다', async () => {
    const onAccept = vi.fn();
    const onDecline = vi.fn();
    const screen = await render(
      <InviteCard invite={INVITE} onAccept={onAccept} onDecline={onDecline} />,
    );
    await expect
      .element(
        screen.getByRole('heading', { name: 'Polaris 팀에 초대되었습니다' }),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText('민석', { exact: true }))
      .toBeVisible();
    await screen.getByRole('button', { name: '초대 수락' }).click();
    expect(onAccept).toHaveBeenCalled();
    await screen.getByRole('button', { name: '거절' }).click();
    expect(onDecline).toHaveBeenCalled();
  });
});

describe('K03 초대 이메일 불일치', () => {
  it('두 이메일을 보여 주고 로그인 방법 연결 · 다른 계정으로 안내한다', async () => {
    const onLinkMethods = vi.fn();
    const onOtherAccount = vi.fn();
    const screen = await render(
      <EmailMismatchCard
        invitedEmail="jieun@example.com"
        accountEmail="jieun.dev@gmail.com"
        onLinkMethods={onLinkMethods}
        onOtherAccount={onOtherAccount}
      />,
    );
    await expect.element(screen.getByText('jieun@example.com')).toBeVisible();
    await expect.element(screen.getByText('jieun.dev@gmail.com')).toBeVisible();
    await screen.getByRole('button', { name: '로그인 방법 연결' }).click();
    expect(onLinkMethods).toHaveBeenCalled();
    await screen.getByRole('button', { name: '다른 계정으로 로그인' }).click();
    expect(onOtherAccount).toHaveBeenCalled();
  });
});

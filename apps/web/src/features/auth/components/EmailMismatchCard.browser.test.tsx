import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { EmailMismatchCard } from '@/features/auth/components/EmailMismatchCard';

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

  it('계정이 없으면(가입 전) 로그인 방법 연결 없이 다른 계정만 안내한다', async () => {
    const screen = await render(
      <EmailMismatchCard
        invitedEmail="jieun@example.com"
        accountEmail="stranger@example.com"
        onOtherAccount={vi.fn()}
      />,
    );
    await expect
      .element(screen.getByRole('button', { name: '다른 계정으로 로그인' }))
      .toBeVisible();
    expect(
      screen.getByRole('button', { name: '로그인 방법 연결' }).query(),
    ).toBeNull();
  });
});

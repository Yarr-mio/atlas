import type { LoginNotice } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { LoginNoticeCard } from '@/features/auth/LoginNoticeCard';
import { LoginPage } from '@/features/auth/LoginPage';

function notice(overrides: Partial<LoginNotice>): LoginNotice {
  return {
    reason: 'email_taken',
    provider: 'github',
    email: 'minseok@example.com',
    existingProviders: ['google'],
    ...overrides,
  };
}

describe('A01 로그인', () => {
  it('Google · GitHub는 서버 로그인 시작 주소로 이동하고, 이메일은 자리만 있다', async () => {
    const screen = await render(<LoginPage />);
    await expect
      .element(screen.getByRole('link', { name: 'Google로 계속하기' }))
      .toHaveAttribute('href', '/api/auth/google/login');
    await expect
      .element(screen.getByRole('link', { name: 'GitHub로 계속하기' }))
      .toHaveAttribute('href', '/api/auth/github/login');
    await expect
      .element(screen.getByRole('button', { name: '이메일로 계속하기' }))
      .toBeDisabled();
  });
});

describe('막힌 로그인 안내', () => {
  it('K02: 기존 수단과 이메일을 보여 주고 그 수단으로 로그인하게 한다 (AC-2)', async () => {
    const onUseOtherAccount = vi.fn();
    const screen = await render(
      <LoginNoticeCard
        notice={notice({})}
        onUseOtherAccount={onUseOtherAccount}
      />,
    );
    await expect
      .element(
        screen.getByRole('heading', { name: '이미 가입된 이메일입니다' }),
      )
      .toBeVisible();
    await expect.element(screen.getByText('minseok@example.com')).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'Google로 계속하기' }))
      .toHaveAttribute('href', '/api/auth/google/login');
    await screen.getByRole('button', { name: '다른 계정 사용' }).click();
    expect(onUseOtherAccount).toHaveBeenCalledOnce();
  });

  it('K05: GitHub 이메일 설정과 다른 제공자를 안내한다 (AC-4)', async () => {
    const screen = await render(
      <LoginNoticeCard
        notice={notice({
          reason: 'verified_email_required',
          email: null,
          existingProviders: [],
        })}
        onUseOtherAccount={vi.fn()}
      />,
    );
    await expect.element(screen.getByText('인증된 이메일 없음')).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'GitHub 이메일 설정 열기' }))
      .toHaveAttribute('href', 'https://github.com/settings/emails');
    await expect
      .element(screen.getByRole('link', { name: 'Google로 계속하기' }))
      .toBeVisible();
  });

  it('초대 없는 첫 로그인은 초대가 필요하다고 알린다 (AC-8)', async () => {
    const screen = await render(
      <LoginNoticeCard
        notice={notice({ reason: 'invite_required', existingProviders: [] })}
        onUseOtherAccount={vi.fn()}
      />,
    );
    await expect
      .element(screen.getByRole('heading', { name: '초대가 필요합니다' }))
      .toBeVisible();
  });
});

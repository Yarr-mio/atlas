import type { LoginNotice } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { EmailLoginCard } from '@/features/auth/components/EmailLoginCard';
import { LoginNoticeCard } from '@/features/auth/components/LoginNoticeCard';
import { LoginPage } from '@/features/auth/components/LoginPage';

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
  it('Google · GitHub는 서버 로그인 시작 주소로 이동하고, 이메일은 A02로 간다', async () => {
    const onEmail = vi.fn();
    const screen = await render(<LoginPage onEmail={onEmail} />);
    await expect
      .element(screen.getByRole('link', { name: 'Google로 계속하기' }))
      .toHaveAttribute('href', '/api/auth/google/login');
    await expect
      .element(screen.getByRole('link', { name: 'GitHub로 계속하기' }))
      .toHaveAttribute('href', '/api/auth/github/login');
    await screen.getByRole('button', { name: '이메일로 계속하기' }).click();
    expect(onEmail).toHaveBeenCalledOnce();
  });
});

const JSON_HEADERS = { 'content-type': 'application/json' };

function problem(status: number, code: string, detail: string): Response {
  return new Response(JSON.stringify({ status, code, detail }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  });
}

/** 요청 경로별 응답을 차례로 돌려주는 가짜 fetch */
function mockApi(responses: Record<string, (() => Response)[]>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const path = typeof input === 'string' ? input : (input as Request).url;
    const next = responses[path]?.shift();
    return Promise.resolve(next ? next() : new Response(null, { status: 500 }));
  });
}

async function renderEmailCard() {
  const onBack = vi.fn();
  const onComplete = vi.fn();
  const screen = await render(
    <EmailLoginCard onBack={onBack} onComplete={onComplete} />,
  );
  return { screen, onBack, onComplete };
}

describe('A02 이메일 인증번호 (AC-9)', () => {
  it('주소로 번호를 받고, 6칸을 채워 확인하면 받은 경로로 이동한다', async () => {
    const fetchMock = mockApi({
      '/api/auth/email/code': [() => new Response(null, { status: 204 })],
      '/api/auth/email/verify': [
        () =>
          new Response(JSON.stringify({ redirectTo: '/' }), {
            headers: JSON_HEADERS,
          }),
      ],
    });
    const { screen, onComplete } = await renderEmailCard();
    await screen.getByLabelText('이메일').fill('minseok@example.com');
    await screen.getByRole('button', { name: '인증번호 받기' }).click();
    await expect.element(screen.getByText('minseok@example.com')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '확인' }))
      .toBeDisabled();

    await screen.getByLabelText('인증번호 1번째 자리').fill('123456');
    await expect
      .element(screen.getByLabelText('인증번호 6번째 자리'))
      .toHaveValue('6');
    await screen.getByRole('button', { name: '확인' }).click();
    await vi.waitFor(() => {
      expect(onComplete).toHaveBeenCalledWith('/');
    });
    const [, init] = fetchMock.mock.calls.at(-1) ?? [];
    expect(JSON.parse(typeof init?.body === 'string' ? init.body : '')).toEqual(
      {
        email: 'minseok@example.com',
        code: '123456',
      },
    );
    fetchMock.mockRestore();
  });

  it('틀린 번호 · 발송 한도는 서버가 준 안내를 보여 준다', async () => {
    const fetchMock = mockApi({
      '/api/auth/email/code': [
        () => new Response(null, { status: 204 }),
        () =>
          problem(
            429,
            'auth.code_rate_limited',
            '40초 뒤에 다시 보낼 수 있습니다.',
          ),
      ],
      '/api/auth/email/verify': [
        () =>
          problem(
            400,
            'auth.code_invalid',
            '인증번호가 맞지 않습니다. 4번 더 입력할 수 있습니다.',
          ),
      ],
    });
    const { screen } = await renderEmailCard();
    await screen.getByLabelText('이메일').fill('minseok@example.com');
    await screen.getByRole('button', { name: '인증번호 받기' }).click();
    await screen.getByLabelText('인증번호 1번째 자리').fill('000000');
    await screen.getByRole('button', { name: '확인' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(
        '인증번호가 맞지 않습니다. 4번 더 입력할 수 있습니다.',
      );
    await screen.getByRole('button', { name: '다시 보내기' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('40초 뒤에 다시 보낼 수 있습니다.');
    fetchMock.mockRestore();
  });

  it('변경은 주소 입력으로, 다른 방법으로 로그인은 A01로 돌아간다', async () => {
    const fetchMock = mockApi({
      '/api/auth/email/code': [() => new Response(null, { status: 204 })],
    });
    const { screen, onBack } = await renderEmailCard();
    await screen.getByLabelText('이메일').fill('minseok@example.com');
    await screen.getByRole('button', { name: '인증번호 받기' }).click();
    await screen.getByRole('button', { name: '변경' }).click();
    await expect
      .element(screen.getByRole('button', { name: '인증번호 받기' }))
      .toBeVisible();
    await screen.getByRole('button', { name: '다른 방법으로 로그인' }).click();
    expect(onBack).toHaveBeenCalledOnce();
    fetchMock.mockRestore();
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

  it('K02: 이메일 인증번호로 왔어도 같은 주소의 Google 계정을 안내한다 (AC-9 · AC-2)', async () => {
    const screen = await render(
      <LoginNoticeCard
        notice={notice({ provider: 'email' })}
        onUseOtherAccount={vi.fn()}
      />,
    );
    await expect
      .element(screen.getByRole('link', { name: 'Google로 계속하기' }))
      .toHaveAttribute('href', '/api/auth/google/login');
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

  it('K03: 이메일 초대와 다른 주소면 두 주소를 보여 주고 다른 계정을 안내한다', async () => {
    const onUseOtherAccount = vi.fn();
    const screen = await render(
      <LoginNoticeCard
        notice={notice({
          reason: 'invite_email_mismatch',
          provider: 'google',
          email: 'stranger@example.com',
          existingProviders: [],
          invitedEmail: 'jieun@example.com',
        })}
        onUseOtherAccount={onUseOtherAccount}
      />,
    );
    await expect
      .element(
        screen.getByRole('heading', {
          name: '이 초대는 다른 이메일로 보낸 것입니다',
        }),
      )
      .toBeVisible();
    await expect.element(screen.getByText('jieun@example.com')).toBeVisible();
    await expect
      .element(screen.getByText('stranger@example.com'))
      .toBeVisible();
    await screen.getByRole('button', { name: '다른 계정으로 로그인' }).click();
    expect(onUseOtherAccount).toHaveBeenCalledOnce();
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

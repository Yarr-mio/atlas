import type { LoginNotice } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { redirectPathOf } from '@/modules/auth/web-redirects.ts';

const notice: LoginNotice = {
  reason: 'identity_taken',
  provider: 'github',
  email: 'a@example.com',
  existingProviders: [],
};

describe('redirectPathOf', () => {
  it('로그인 · 가입은 홈으로', () => {
    expect(
      redirectPathOf('login', {
        kind: 'signed_in',
        sessionToken: 't',
        next: null,
      }),
    ).toBe('/');
  });

  it('연결은 로그인 방법 탭으로', () => {
    expect(redirectPathOf('link', { kind: 'linked' })).toBe(
      '/me/settings?tab=login',
    );
  });

  it('막힌 로그인은 안내 화면으로, 이메일은 URL에 싣지 않는다', () => {
    expect(redirectPathOf('login', { kind: 'rejected', notice })).toBe(
      '/login?notice=1',
    );
  });

  it('막힌 연결은 로그인 방법 탭에 이유만 싣는다', () => {
    expect(redirectPathOf('link', { kind: 'rejected', notice })).toBe(
      '/me/settings?tab=login&error=identity_taken',
    );
  });
});

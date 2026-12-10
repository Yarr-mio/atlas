import { type LoginProvider, OAuthProvider } from '@polaris/schema';
import { API_BASE } from '@/features/auth/api-client';

export const PROVIDER_LABEL: Record<LoginProvider, string> = {
  google: 'Google',
  github: 'GitHub',
  email: '이메일 인증번호',
};

export const OAUTH_PROVIDERS: readonly OAuthProvider[] = ['google', 'github'];

/** 제공자 로그인 시작 (전체 페이지 이동) */
export function loginUrl(provider: OAuthProvider): string {
  return `${API_BASE}/auth/${provider}/login`;
}

/** 로그인한 상태에서 다른 수단 연결 시작 (AC-3) */
export function linkUrl(provider: OAuthProvider): string {
  return `${API_BASE}/auth/${provider}/link`;
}

/** 다른 제공자 (K05의 "다른 방법으로 계속") */
export function otherProvider(provider: LoginProvider): OAuthProvider {
  return (
    OAUTH_PROVIDERS.find((p) => p !== provider) ?? OAuthProvider.enum.google
  );
}

export const GITHUB_EMAIL_SETTINGS_URL = 'https://github.com/settings/emails';

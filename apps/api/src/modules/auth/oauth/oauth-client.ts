import type { OAuthProvider } from '@polaris/schema';

/** 제공자가 확인해 준 사용자 정보. email은 인증된 이메일만 담고, 없으면 null (AC-4) */
export interface ProviderProfile {
  providerUserId: string;
  verifiedEmail: string | null;
  name: string | null;
  avatarUrl: string | null;
}

/** 제공자 로그인 한 종류. 테스트에서는 가짜로 바꾼다 */
export interface OAuthClient {
  authorizationUrl(state: string, redirectUri: string): string;
  exchange(code: string, redirectUri: string): Promise<ProviderProfile>;
}

/** 설정된 제공자만 들어 있다 (환경 변수에 키가 없으면 빠짐) */
export type OAuthClients = Partial<Record<OAuthProvider, OAuthClient>>;

export const OAUTH_CLIENTS = Symbol('OAUTH_CLIENTS');

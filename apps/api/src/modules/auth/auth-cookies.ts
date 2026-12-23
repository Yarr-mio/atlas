import type {
  CookieOptions,
  CookieResponse,
  HttpRequest,
} from '@/common/http/http-types.ts';
import { headerOf } from '@/common/http/http-types.ts';
import { readCookie } from '@/common/http/cookies.ts';
import { NodeEnv } from '@/common/env/env.ts';
import { MINUTE_MS } from '@/common/time/durations.ts';

const SHORT_COOKIE_MINUTES = 10;
const HOUR_MINUTES = 60;
const INVITE_COOKIE_HOURS = 24;

/** 쿠키 이름과 수명 */
export const AuthCookie = {
  Session: 'polaris_session',
  OAuthFlow: 'polaris_oauth',
  OAuthReturn: 'polaris_oauth_return',
  LoginNotice: 'polaris_login_notice',
  Invite: 'polaris_invite',
} as const;
export type AuthCookie = (typeof AuthCookie)[keyof typeof AuthCookie];

/** 제공자 로그인 왕복 · 막힌 로그인 안내가 살아 있는 시간 */
export const SHORT_COOKIE_MS = SHORT_COOKIE_MINUTES * MINUTE_MS;

/** 로그인 전에 연 초대 토큰을 로그인 · 가입을 거쳐 수락까지 보관하는 시간 (AC-7) */
export const INVITE_COOKIE_MS = INVITE_COOKIE_HOURS * HOUR_MINUTES * MINUTE_MS;

/** 운영에서만 Secure (개발 서버는 http) */
export function useSecureCookies(nodeEnv: NodeEnv): boolean {
  return nodeEnv === NodeEnv.enum.production;
}

/** HttpOnly · SameSite=Lax. 운영에서는 Secure */
export function cookieOptions(secure: boolean, maxAge?: number): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge };
}

export function readAuthCookie(
  request: HttpRequest,
  name: AuthCookie,
): string | null {
  return readCookie(headerOf(request, 'cookie') ?? undefined, name);
}

export function clearAuthCookie(
  response: CookieResponse,
  name: AuthCookie,
  secure: boolean,
): void {
  response.clearCookie(name, cookieOptions(secure));
}

/** 로그인 후 복귀할 OAuth 동의 화면 경로가 같은 출처 내부 경로인지 검증한다 */
export function isSafeOAuthReturn(path: string | null): path is string {
  return (
    path !== null &&
    path.startsWith('/oauth/consent?') &&
    !path.includes('://') &&
    !path.startsWith('//')
  );
}

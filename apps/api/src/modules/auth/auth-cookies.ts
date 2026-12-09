import type {
  CookieOptions,
  CookieResponse,
  HttpRequest,
} from '@/common/http/http-types.ts';
import { headerOf } from '@/common/http/http-types.ts';
import { readCookie } from '@/common/http/cookies.ts';
import { NodeEnv } from '@/common/env/env.ts';

const MINUTE_MS = 60_000;
const SHORT_COOKIE_MINUTES = 10;

/** 쿠키 이름과 수명 */
export const AuthCookie = {
  Session: 'polaris_session',
  OAuthFlow: 'polaris_oauth',
  LoginNotice: 'polaris_login_notice',
} as const;
export type AuthCookie = (typeof AuthCookie)[keyof typeof AuthCookie];

/** 제공자 로그인 왕복 · 막힌 로그인 안내가 살아 있는 시간 */
export const SHORT_COOKIE_MS = SHORT_COOKIE_MINUTES * MINUTE_MS;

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

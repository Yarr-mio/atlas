import type { CookieResponse } from '@/common/http/http-types.ts';
import {
  AuthCookie,
  cookieOptions,
  SHORT_COOKIE_MS,
} from '@/modules/auth/auth-cookies.ts';
import {
  type LoginResult,
  LoginResultKind,
} from '@/modules/auth/login.service.ts';
import { encodeNotice } from '@/modules/auth/login-notice-cookie.ts';
import { SESSION_TTL_MS } from '@/modules/auth/session.service.ts';

/** 로그인 판정 결과를 쿠키로 남긴다: 로그인이면 세션, 막혔으면 안내 */
export function writeLoginResultCookies(
  response: CookieResponse,
  result: LoginResult,
  secure: boolean,
): void {
  if (result.kind === LoginResultKind.SignedIn) {
    response.cookie(
      AuthCookie.Session,
      result.sessionToken,
      cookieOptions(secure, SESSION_TTL_MS),
    );
  }
  if (result.kind === LoginResultKind.Rejected) {
    response.cookie(
      AuthCookie.LoginNotice,
      encodeNotice(result.notice),
      cookieOptions(secure, SHORT_COOKIE_MS),
    );
  }
}

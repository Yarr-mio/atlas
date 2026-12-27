import { LoginProvider } from '@polaris/schema';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import {
  APP_ORIGIN,
  type AuthApp,
  cookieHeader,
  cookiesOf,
} from './auth-app.ts';
import { oauthFlow } from './oauth-flow.ts';
import { profile } from './workspace-fixture.ts';

/** 로그인 전에 브라우저에 남아 있는 쿠키 */
export interface HeldCookies {
  invite?: string;
  oauthReturn?: string;
}

export interface LoginOutcome {
  /** 로그인 뒤 웹이 여는 경로 */
  path: string;
  /** 세션 토큰. 막힌 로그인이면 없음 */
  session: string | undefined;
  response: Response;
}

function postJson(
  auth: AuthApp,
  path: string,
  body: unknown,
  cookie = '',
): Promise<Response> {
  return fetch(`${auth.baseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
}

export function sendEmailCode(auth: AuthApp, email: string): Promise<Response> {
  return postJson(auth, '/auth/email/code', { email });
}

async function emailLogin(
  auth: AuthApp,
  email: string,
  held: HeldCookies,
): Promise<{ path: string; response: Response }> {
  await sendEmailCode(auth, email);
  const response = await postJson(
    auth,
    '/auth/email/verify',
    { email, code: auth.mailer.lastCodeTo(email) },
    cookieHeader({
      [AuthCookie.Invite]: held.invite,
      [AuthCookie.OAuthReturn]: held.oauthReturn,
    }),
  );
  const { redirectTo } = (await response.json()) as { redirectTo: string };
  return { path: redirectTo, response };
}

/** 그 이메일로 처음 보는 로그인 수단(Google · GitHub · 인증번호)을 써서 로그인을 끝까지 돈다 */
export async function firstLogin(
  auth: AuthApp,
  provider: LoginProvider,
  email: string,
  held: HeldCookies = {},
): Promise<LoginOutcome> {
  if (provider === LoginProvider.enum.email) {
    const { path, response } = await emailLogin(auth, email, held);
    return { path, session: sessionOf(response), response };
  }
  const response = await oauthFlow(auth, provider, profile(email), held);
  const location = response.headers.get('location') ?? '';
  return {
    path: location.replace(APP_ORIGIN, ''),
    session: sessionOf(response),
    response,
  };
}

function sessionOf(response: Response): string | undefined {
  return cookiesOf(response).get(AuthCookie.Session);
}

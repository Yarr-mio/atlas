import type { OAuthProvider } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import type { ProviderProfile } from '@/modules/auth/oauth/oauth-client.ts';
import { type AuthApp, cookieHeader, cookiesOf } from './auth-app.ts';

export const TEST_USER_AGENT = 'Mozilla/5.0 (Macintosh) Chrome/131.0';

export interface OAuthFlowOptions {
  mode?: 'login' | 'link';
  session?: string;
  invite?: string;
  /** MCP 연결 도중 로그인으로 넘어올 때 남은 복귀 경로 쿠키 */
  oauthReturn?: string;
}

/** 시작 → 가짜 제공자 → 콜백까지 한 번 돈다 */
export async function oauthFlow(
  auth: AuthApp,
  provider: OAuthProvider,
  who: ProviderProfile,
  { mode = 'login', session, invite, oauthReturn }: OAuthFlowOptions = {},
): Promise<Response> {
  const start = await fetch(`${auth.baseUrl}/auth/${provider}/${mode}`, {
    redirect: 'manual',
    headers: { cookie: cookieHeader({ [AuthCookie.Session]: session }) },
  });
  expect(start.status).toBe(302);
  const state = new URL(start.headers.get('location') ?? '').searchParams.get(
    'state',
  );
  const code = randomUUID();
  auth.fakes[provider].profiles.set(code, who);
  return fetch(
    `${auth.baseUrl}/auth/${provider}/callback?code=${code}&state=${state}`,
    {
      redirect: 'manual',
      headers: {
        cookie: cookieHeader({
          [AuthCookie.OAuthFlow]: cookiesOf(start).get(AuthCookie.OAuthFlow),
          [AuthCookie.Session]: session,
          [AuthCookie.Invite]: invite,
          [AuthCookie.OAuthReturn]: oauthReturn,
        }),
        'user-agent': TEST_USER_AGENT,
      },
    },
  );
}

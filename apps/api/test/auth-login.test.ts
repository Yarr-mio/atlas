import type { OAuthProvider } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ProviderProfile } from '@/modules/auth/oauth/oauth-client.ts';
import {
  ALLOWED_EMAIL,
  APP_ORIGIN,
  type AuthApp,
  cookieHeader,
  cookiesOf,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
// 리뷰(2026-12-17): 쿠키 이름을 글자로 다시 두지 않고 AuthCookie를 쓴다(테스트 10곳 공통)
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';

const CONTAINER_TIMEOUT_MS = 120_000;

let testDb: TestDatabase;
let auth: AuthApp;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

function profile(overrides: Partial<ProviderProfile> = {}): ProviderProfile {
  return {
    providerUserId: randomUUID(),
    verifiedEmail: `${randomUUID()}@example.com`,
    name: '민석',
    avatarUrl: null,
    ...overrides,
  };
}

interface FlowOptions {
  mode?: 'login' | 'link';
  session?: string;
}

/** 시작 → 가짜 제공자 → 콜백까지 한 번 돈다 */
async function signInWith(
  provider: OAuthProvider,
  who: ProviderProfile,
  { mode = 'login', session }: FlowOptions = {},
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
        }),
        'user-agent': 'Mozilla/5.0 (Macintosh) Chrome/131.0',
      },
    },
  );
}

async function signUpOwner(email: string): Promise<{
  who: ProviderProfile;
  session: string;
}> {
  const who = profile({ verifiedEmail: email });
  await testDb.prisma.user.deleteMany({ where: { email } });
  const res = await signInWith('google', who);
  const session = cookiesOf(res).get(AuthCookie.Session) ?? '';
  expect(session).not.toBe('');
  return { who, session };
}

function api(path: string, session: string, init: RequestInit = {}) {
  return fetch(`${auth.baseUrl}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      cookie: cookieHeader({ [AuthCookie.Session]: session }),
    },
  });
}

describe('로그인 판정 순서 (API 통합)', () => {
  it('새 사용자: 허용 목록이면 가입하고 세션 쿠키를 준 뒤 팀 만들기로 보낸다 (AC-8)', async () => {
    const res = await signInWith(
      'google',
      profile({ verifiedEmail: ALLOWED_EMAIL }),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(`${APP_ORIGIN}/w/new`);
    expect(cookiesOf(res).get(AuthCookie.Session)).toBeTruthy();
    const user = await testDb.prisma.user.findUniqueOrThrow({
      where: { email: ALLOWED_EMAIL },
      include: { identities: true, sessions: true },
    });
    expect(user.identities).toHaveLength(1);
    expect(user.sessions[0]?.idHash).not.toBe(
      cookiesOf(res).get(AuthCookie.Session),
    );
  });

  it('기존 수단: 같은 user로 로그인하고 수단 이메일을 갱신한다 (AC-1)', async () => {
    const { who } = await signUpOwner(ALLOWED_EMAIL);
    const changed = { ...who, verifiedEmail: 'renamed@example.com' };
    const res = await signInWith('google', changed);
    expect(res.headers.get('location')).toBe(`${APP_ORIGIN}/`);
    const identity = await testDb.prisma.authIdentity.findFirstOrThrow({
      where: { providerUserId: who.providerUserId },
      include: { user: true },
    });
    expect(identity.email).toBe('renamed@example.com');
    expect(identity.user.email).toBe(ALLOWED_EMAIL);
  });

  it('같은 이메일 다른 수단: 합치지 않고 기존 수단을 안내한다 (AC-2)', async () => {
    await signUpOwner(ALLOWED_EMAIL);
    const res = await signInWith(
      'github',
      profile({ verifiedEmail: 'Owner@Example.com' }),
    );
    expect(res.headers.get('location')).toBe(`${APP_ORIGIN}/login?notice=1`);
    expect(cookiesOf(res).get(AuthCookie.Session)).toBeFalsy();
    const notice = await fetch(`${auth.baseUrl}/auth/notice`, {
      headers: {
        cookie: cookieHeader({
          [AuthCookie.LoginNotice]: cookiesOf(res).get(AuthCookie.LoginNotice),
        }),
      },
    });
    expect(await notice.json()).toEqual({
      notice: {
        reason: 'email_taken',
        provider: 'github',
        email: ALLOWED_EMAIL,
        existingProviders: ['google'],
      },
    });
    expect(
      await testDb.prisma.authIdentity.count({
        where: { user: { email: ALLOWED_EMAIL } },
      }),
    ).toBe(1);
  });

  it('초대 없음: 허용 목록 밖이면 가입하지 않는다 (AC-8)', async () => {
    const who = profile();
    const res = await signInWith('github', who);
    expect(res.headers.get('location')).toBe(`${APP_ORIGIN}/login?notice=1`);
    expect(
      await testDb.prisma.user.count({
        where: { email: who.verifiedEmail ?? '' },
      }),
    ).toBe(0);
  });

  it('인증된 이메일이 없으면 막는다 (AC-4, K05)', async () => {
    const res = await signInWith('github', profile({ verifiedEmail: null }));
    expect(res.headers.get('location')).toBe(`${APP_ORIGIN}/login?notice=1`);
    expect(cookiesOf(res).get(AuthCookie.Session)).toBeFalsy();
  });

  it('state가 다르면 400 auth.state_mismatch', async () => {
    const res = await fetch(
      `${auth.baseUrl}/auth/google/callback?code=x&state=forged`,
      {
        redirect: 'manual',
        headers: { cookie: `${AuthCookie.OAuthFlow}=bogus` },
      },
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: 'auth.state_mismatch' });
  });
});

describe('로그인 수단 연결 · 해제 (AC-3)', () => {
  it('로그인한 상태에서 다른 제공자를 연결하고, 하나 남으면 해제를 막는다', async () => {
    const { session } = await signUpOwner(ALLOWED_EMAIL);
    const linked = await signInWith(
      'github',
      profile({ verifiedEmail: 'other@example.com' }),
      { mode: 'link', session },
    );
    expect(linked.headers.get('location')).toBe(
      `${APP_ORIGIN}/me/settings?tab=login`,
    );
    const list = (await (await api('/me/identities', session)).json()) as {
      items: { id: string; provider: string }[];
    };
    expect(list.items.map((i) => i.provider)).toEqual(['google', 'github']);
    const [google, github] = list.items;

    const blocked = await api(`/me/identities/${google?.id}`, session, {
      method: 'DELETE',
    });
    expect(await blocked.json()).toMatchObject({
      code: 'auth.identity_is_account_email',
    });
    expect(
      (await api(`/me/identities/${github?.id}`, session, { method: 'DELETE' }))
        .status,
    ).toBe(204);
    const last = await api(`/me/identities/${google?.id}`, session, {
      method: 'DELETE',
    });
    expect(last.status).toBe(409);
    expect(await last.json()).toMatchObject({ code: 'auth.last_identity' });
  });

  it('다른 계정에 연결된 수단은 연결을 거부한다', async () => {
    const taken = profile();
    await testDb.prisma.user.create({
      data: {
        email: taken.verifiedEmail ?? '',
        name: '다른 사람',
        identities: {
          create: {
            provider: 'github',
            providerUserId: taken.providerUserId,
            email: taken.verifiedEmail ?? '',
            emailVerified: true,
          },
        },
      },
    });
    const { session } = await signUpOwner(ALLOWED_EMAIL);
    const res = await signInWith('github', taken, { mode: 'link', session });
    expect(res.headers.get('location')).toBe(
      `${APP_ORIGIN}/me/settings?tab=login&error=identity_taken`,
    );
  });

  it('계정 이메일은 연결된 수단의 인증된 이메일 중에서만 바꾼다 (AC-4)', async () => {
    const { session } = await signUpOwner(ALLOWED_EMAIL);
    await signInWith(
      'github',
      profile({ verifiedEmail: 'second@example.com' }),
      {
        mode: 'link',
        session,
      },
    );
    const ok = await api('/me', session, {
      method: 'PATCH',
      body: JSON.stringify({ email: 'second@example.com', name: '새 이름' }),
    });
    expect(await ok.json()).toMatchObject({
      email: 'second@example.com',
      name: '새 이름',
    });
    const bad = await api('/me', session, {
      method: 'PATCH',
      body: JSON.stringify({ email: 'nobody@example.com' }),
    });
    expect(bad.status).toBe(422);
  });
});

describe('세션 (S-1, F03)', () => {
  it('만료된 세션은 401이다', async () => {
    const { session } = await signUpOwner(ALLOWED_EMAIL);
    expect((await api('/me', session)).status).toBe(200);
    await testDb.prisma.session.updateMany({
      where: { user: { email: ALLOWED_EMAIL } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const res = await api('/me', session);
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ code: 'auth.unauthenticated' });
  });

  it('기기 목록 · 기기 끊기 · 다른 모든 기기 로그아웃 · 로그아웃', async () => {
    const { who, session: first } = await signUpOwner(ALLOWED_EMAIL);
    const second =
      cookiesOf(await signInWith('google', who)).get(AuthCookie.Session) ?? '';
    const third =
      cookiesOf(await signInWith('google', who)).get(AuthCookie.Session) ?? '';

    const list = (await (await api('/me/sessions', first)).json()) as {
      items: { id: string; current: boolean; userAgent: string }[];
    };
    expect(list.items).toHaveLength(3);
    expect(list.items.filter((s) => s.current)).toHaveLength(1);
    const other = list.items.find((s) => !s.current);
    expect(
      (await api(`/me/sessions/${other?.id}`, first, { method: 'DELETE' }))
        .status,
    ).toBe(204);

    expect(
      (await api('/me/sessions', first, { method: 'DELETE' })).status,
    ).toBe(204);
    expect((await api('/me', second)).status).toBe(401);
    expect((await api('/me', third)).status).toBe(401);

    const out = await api('/auth/logout', first, { method: 'POST' });
    expect(out.status).toBe(204);
    expect((await api('/me', first)).status).toBe(401);
  });
});

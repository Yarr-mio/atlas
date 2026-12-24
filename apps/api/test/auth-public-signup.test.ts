import {
  EmailCodePolicy,
  LoginProvider,
  OAUTH_AUTHORIZE_PATH,
} from '@polaris/schema';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { WebPath } from '@/modules/auth/web-redirects.ts';
import { type AuthApp, cookiesOf, startAuthApp } from './support/auth-app.ts';
import { firstLogin, sendEmailCode } from './support/first-login.ts';
import { authorizeQs, registerDcrClient } from './support/oauth-fixture.ts';
import { oauthFlow } from './support/oauth-flow.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import { profile, WorkspaceFixture } from './support/workspace-fixture.ts';

const PROVIDERS = LoginProvider.options;
const RESEND_GAP_MS = (EmailCodePolicy.resendSeconds + 1) * 1000;
const SLUG_SUFFIX_BYTES = 4;
const CREATED = 201;
const NO_CONTENT = 204;
const TOO_MANY_REQUESTS = 429;

const newEmail = () => `${randomUUID()}@example.com`;
const newSlug = () => `team-${randomBytes(SLUG_SUFFIX_BYTES).toString('hex')}`;

interface SignupServer {
  db: TestDatabase;
  auth: AuthApp;
  /** 허용 목록 계정이 만든 팀(초대를 보내는 쪽) */
  team: WorkspaceFixture;
}

/** 그 설정으로 서버를 띄우고 초대를 보낼 팀을 만들어 둔다 */
function signupServer(publicSignup: string | undefined): SignupServer {
  const server = {} as SignupServer;
  beforeAll(async () => {
    server.db = await startTestDatabase();
    server.auth = await startAuthApp(server.db.databaseUrl, { publicSignup });
    server.team = new WorkspaceFixture(server.db, server.auth, 'inviter');
    const owner = await server.team.createOwnerTeam();
    expect(owner.headers.get('location')).toContain(WebPath.CreateTeam);
  }, CONTAINER_TIMEOUT_MS);
  afterAll(async () => {
    await server.auth.app.close();
    await server.db.stop();
  });
  /** IP당 발송 한도가 테스트 사이에 쌓이지 않게 비운다 */
  beforeEach(async () => {
    await server.db.prisma.emailLoginCode.deleteMany();
  });
  return server;
}

/** 공개 가입을 켜도 꺼도 같아야 하는 판정 (허용 목록 계정의 가입은 signupServer가 확인한다) */
function itKeepsSignupRules(server: SignupServer): void {
  it.each(PROVIDERS)(
    '%s: 이미 있는 이메일은 합치지 않고 막는다 (AC-2)',
    async (provider) => {
      const other = PROVIDERS.find((p) => p !== provider) ?? provider;
      const email = newEmail();
      const user = await server.db.prisma.user.create({
        data: {
          email,
          name: '먼저 가입한 사람',
          identities: {
            create: {
              provider: other,
              providerUserId: randomUUID(),
              email,
              emailVerified: true,
            },
          },
        },
      });
      const result = await firstLogin(server.auth, provider, email);
      expect(result.path).toBe(WebPath.LoginNotice);
      expect(result.session).toBeFalsy();
      expect(await server.team.notice(result.response)).toEqual({
        notice: {
          reason: 'email_taken',
          provider,
          email,
          existingProviders: [other],
        },
      });
      expect(
        await server.db.prisma.authIdentity.count({
          where: { userId: user.id },
        }),
      ).toBe(1);
    },
  );

  it.each(PROVIDERS)(
    '%s: 이메일 초대를 연 채 다른 주소로 오면 가입하지 않는다 (AC-5)',
    async (provider) => {
      const invited = newEmail();
      const stranger = newEmail();
      const invite = await server.team.inviteEmail(invited);
      const result = await firstLogin(server.auth, provider, stranger, {
        invite,
      });
      expect(result.path).toBe(WebPath.LoginNotice);
      expect(result.session).toBeFalsy();
      expect(await server.team.notice(result.response)).toMatchObject({
        notice: { reason: 'invite_email_mismatch', invitedEmail: invited },
      });
      expect(await server.team.userCount(stranger)).toBe(0);
    },
  );

  it.each(PROVIDERS)(
    '%s: 초대받은 주소로 가입하면 팀 만들기가 아니라 초대 수락으로 간다 (AC-7)',
    async (provider) => {
      const email = newEmail();
      const invite = await server.team.inviteEmail(email);
      const result = await firstLogin(server.auth, provider, email, { invite });
      expect(result.path).toBe(WebPath.AcceptInvite);
      expect(result.session).toBeTruthy();
    },
  );

  it('초대 링크를 연 채 가입하면 초대 수락으로 간다 (AC-6)', async () => {
    const { url } = await server.team.createLink();
    const invite = url.slice(url.lastIndexOf('/') + 1);
    const result = await firstLogin(
      server.auth,
      LoginProvider.enum.google,
      newEmail(),
      { invite },
    );
    expect(result.path).toBe(WebPath.AcceptInvite);
    expect(result.session).toBeTruthy();
  });

  it('확인된 이메일이 없으면 가입하지 않는다 (AC-4)', async () => {
    const before = await server.db.prisma.user.count();
    const response = await oauthFlow(server.auth, LoginProvider.enum.github, {
      ...profile(newEmail()),
      verifiedEmail: null,
    });
    expect(cookiesOf(response).get(AuthCookie.Session)).toBeFalsy();
    expect(await server.team.notice(response)).toMatchObject({
      notice: { reason: 'verified_email_required' },
    });
    expect(await server.db.prisma.user.count()).toBe(before);
  });
}

describe.each([
  { label: '설정 안 함', publicSignup: undefined },
  { label: 'false', publicSignup: 'false' },
])('공개 가입 꺼짐 (PUBLIC_SIGNUP: $label)', ({ publicSignup }) => {
  const server = signupServer(publicSignup);

  it.each(PROVIDERS)(
    '%s: 초대 없는 첫 로그인은 가입하지 않고 초대가 필요하다고 알린다 (AC-8)',
    async (provider) => {
      const email = newEmail();
      const result = await firstLogin(server.auth, provider, email);
      expect(result.path).toBe(WebPath.LoginNotice);
      expect(result.session).toBeFalsy();
      expect(await server.team.notice(result.response)).toMatchObject({
        notice: { reason: 'invite_required', provider, email },
      });
      expect(await server.team.userCount(email)).toBe(0);
    },
  );

  it('만료된 초대를 들고 오면 초대가 필요하다고 알린다', async () => {
    const email = newEmail();
    const invite = await server.team.inviteEmail(email);
    await server.team.expireInvites(email);
    const result = await firstLogin(
      server.auth,
      LoginProvider.enum.google,
      email,
      { invite },
    );
    expect(await server.team.notice(result.response)).toMatchObject({
      notice: { reason: 'invite_required' },
    });
  });

  itKeepsSignupRules(server);
});

describe('공개 가입 켜짐 (PUBLIC_SIGNUP: true)', () => {
  const server = signupServer('true');

  const createTeam = (session: string | undefined, slug: string) =>
    server.team.post('/workspaces', { session }, { name: '새 팀', slug });

  it.each(PROVIDERS)(
    '%s: 초대 없는 첫 로그인이 가입 → 팀 만들기로 이어진다 (AC-8)',
    async (provider) => {
      const email = newEmail();
      const slug = newSlug();
      const result = await firstLogin(server.auth, provider, email);
      expect(result.path).toBe(WebPath.CreateTeam);
      const user = await server.db.prisma.user.findUniqueOrThrow({
        where: { email },
        include: { identities: true },
      });
      expect(user.identities).toEqual([
        expect.objectContaining({ provider, email, emailVerified: true }),
      ]);
      expect((await createTeam(result.session, slug)).status).toBe(CREATED);
      const list = await server.team.api('/workspaces', {
        session: result.session,
      });
      expect(await list.json()).toMatchObject({
        items: [{ slug, role: 'owner' }],
      });
    },
  );

  it('만료된 초대를 들고 오면 초대 없는 사람처럼 팀 만들기로 간다', async () => {
    const email = newEmail();
    const invite = await server.team.inviteEmail(email);
    await server.team.expireInvites(email);
    const result = await firstLogin(
      server.auth,
      LoginProvider.enum.google,
      email,
      { invite },
    );
    expect(result.path).toBe(WebPath.CreateTeam);
  });

  it.each(PROVIDERS)(
    '%s: MCP 연결 도중 처음 가입하면 동의 화면이 아니라 팀 만들기로 가고, 팀을 만들 수 있다',
    async (provider) => {
      const clientId = await registerDcrClient(server.auth);
      const authorize = await fetch(
        `${server.auth.baseUrl}${OAUTH_AUTHORIZE_PATH}?${authorizeQs(clientId)}`,
        { redirect: 'manual' },
      );
      const oauthReturn = cookiesOf(authorize).get(AuthCookie.OAuthReturn);
      expect(oauthReturn).toBeTruthy();

      const result = await firstLogin(server.auth, provider, newEmail(), {
        oauthReturn,
      });
      expect(result.path).toBe(WebPath.CreateTeam);
      expect(cookiesOf(result.response).has(AuthCookie.OAuthReturn)).toBe(
        false,
      );
      expect((await createTeam(result.session, newSlug())).status).toBe(
        CREATED,
      );
    },
  );

  it('인증번호는 가입한 주소에도 시간당 한도까지만 보낸다 (AC-9)', async () => {
    const email = newEmail();
    const signup = await firstLogin(
      server.auth,
      LoginProvider.enum.email,
      email,
    );
    expect(signup.path).toBe(WebPath.CreateTeam);
    const waitForResend = () =>
      server.db.prisma.emailLoginCode.updateMany({
        where: { email },
        data: { createdAt: new Date(Date.now() - RESEND_GAP_MS) },
      });

    expect((await sendEmailCode(server.auth, email)).status).toBe(
      TOO_MANY_REQUESTS,
    );
    for (let sent = 1; sent < EmailCodePolicy.perEmailPerHour; sent += 1) {
      await waitForResend();
      expect((await sendEmailCode(server.auth, email)).status).toBe(NO_CONTENT);
    }
    await waitForResend();
    expect((await sendEmailCode(server.auth, email)).status).toBe(
      TOO_MANY_REQUESTS,
    );
  });

  it('한 IP에서 새 주소로 바꿔 가며 가입해도 시간당 한도에서 멈춘다 (AC-9)', async () => {
    for (let sent = 0; sent < EmailCodePolicy.perIpPerHour; sent += 1) {
      const signup = await firstLogin(
        server.auth,
        LoginProvider.enum.email,
        newEmail(),
      );
      expect(signup.path).toBe(WebPath.CreateTeam);
    }
    expect((await sendEmailCode(server.auth, newEmail())).status).toBe(
      TOO_MANY_REQUESTS,
    );
  });

  itKeepsSignupRules(server);
});

describe('PUBLIC_SIGNUP 값이 잘못됨', () => {
  it.each(['', 'yes', '1', 'TRUE'])(
    '%j이면 서버가 뜨지 않는다',
    async (value) => {
      const db = await startTestDatabase();
      try {
        await expect(
          startAuthApp(db.databaseUrl, { publicSignup: value }),
        ).rejects.toThrow(/PUBLIC_SIGNUP/);
      } finally {
        await db.stop();
      }
    },
  );
});

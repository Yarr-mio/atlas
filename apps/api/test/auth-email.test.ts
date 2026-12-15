import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  ALLOWED_EMAIL,
  type AuthApp,
  cookieHeader,
  cookiesOf,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { INVITE, WorkspaceFixture } from './support/workspace-fixture.ts';
// 리뷰(2026-12-17): 쿠키 이름을 글자로 다시 두지 않고 AuthCookie를 쓴다(테스트 10곳 공통)
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const RESEND_GAP_MS = 61_000;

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

/** 테스트마다 발송 기록 · 허용 목록 계정을 비운다 (IP당 한도가 테스트 사이에 쌓이지 않게) */
beforeEach(async () => {
  await testDb.prisma.emailLoginCode.deleteMany();
  await testDb.prisma.user.deleteMany({ where: { email: ALLOWED_EMAIL } });
});

const newEmail = () => `${randomUUID()}@example.com`;

function post(path: string, body: unknown, cookie = ''): Promise<Response> {
  return fetch(`${auth.baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'user-agent': 'Mozilla/5.0 (Macintosh) Chrome/131.0',
      cookie,
    },
    body: JSON.stringify(body),
  });
}

const sendCode = (email: string) => post('/auth/email/code', { email });
const verify = (email: string, code: string, cookie?: string) =>
  post('/auth/email/verify', { email, code }, cookie);

/** 지난 발송을 과거로 옮긴다 (재발송 간격 · 시간당 한도 확인용) */
async function shiftSends(email: string, ms: number): Promise<void> {
  const rows = await testDb.prisma.emailLoginCode.findMany({
    where: { email },
  });
  for (const row of rows) {
    await testDb.prisma.emailLoginCode.update({
      where: { id: row.id },
      data: { createdAt: new Date(row.createdAt.getTime() - ms) },
    });
  }
}

const ZEROS = '000000';
const ONES = '111111';

function wrongCodeOf(code: string): string {
  return code === ZEROS ? ONES : ZEROS;
}

async function problemCode(res: Response): Promise<unknown> {
  return ((await res.json()) as { code?: unknown }).code;
}

describe('이메일 인증번호 로그인 (AC-9, API 통합)', () => {
  it('번호를 보내고 맞으면 허용 목록 사용자를 email 수단으로 가입시킨다 (AC-8)', async () => {
    expect((await sendCode(' Owner@Example.com ')).status).toBe(204);
    const code = auth.mailer.lastCodeTo(ALLOWED_EMAIL);
    const row = await testDb.prisma.emailLoginCode.findFirstOrThrow({
      where: { email: ALLOWED_EMAIL },
    });
    expect(row.codeHash).not.toContain(code);

    const res = await verify(ALLOWED_EMAIL, code);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ redirectTo: '/w/new' });
    expect(cookiesOf(res).get(AuthCookie.Session)).toBeTruthy();
    const user = await testDb.prisma.user.findUniqueOrThrow({
      where: { email: ALLOWED_EMAIL },
      include: { identities: true },
    });
    expect(user.name).toBe('owner');
    expect(user.identities).toEqual([
      expect.objectContaining({
        provider: 'email',
        providerUserId: ALLOWED_EMAIL,
        email: ALLOWED_EMAIL,
        emailVerified: true,
      }),
    ]);
  });

  it('이미 연결된 email 수단이면 같은 user로 로그인한다 (AC-1)', async () => {
    await sendCode(ALLOWED_EMAIL);
    await verify(ALLOWED_EMAIL, auth.mailer.lastCodeTo(ALLOWED_EMAIL));
    await shiftSends(ALLOWED_EMAIL, RESEND_GAP_MS);
    await sendCode(ALLOWED_EMAIL);
    const res = await verify(
      ALLOWED_EMAIL,
      auth.mailer.lastCodeTo(ALLOWED_EMAIL),
    );
    expect(cookiesOf(res).get(AuthCookie.Session)).toBeTruthy();
    expect(
      await testDb.prisma.authIdentity.count({
        where: { providerUserId: ALLOWED_EMAIL },
      }),
    ).toBe(1);
  });

  it('틀린 번호는 다시 입력할 수 있다', async () => {
    const email = newEmail();
    await sendCode(email);
    const code = auth.mailer.lastCodeTo(email);
    const wrong = await verify(email, wrongCodeOf(code));
    expect(wrong.status).toBe(400);
    expect(await problemCode(wrong)).toBe('auth.code_invalid');
    expect((await verify(email, code)).status).toBe(200);
  });

  it('5번 틀리면 그 번호는 무효다 (맞는 번호도 거부)', async () => {
    const email = newEmail();
    await sendCode(email);
    const code = auth.mailer.lastCodeTo(email);
    const codes: unknown[] = [];
    for (let i = 0; i < 5; i += 1) {
      codes.push(await problemCode(await verify(email, wrongCodeOf(code))));
    }
    expect(codes).toEqual([
      'auth.code_invalid',
      'auth.code_invalid',
      'auth.code_invalid',
      'auth.code_invalid',
      'auth.code_expired',
    ]);
    expect(await problemCode(await verify(email, code))).toBe(
      'auth.code_expired',
    );
  });

  it('10분이 지나면 만료다', async () => {
    const email = newEmail();
    await sendCode(email);
    await testDb.prisma.emailLoginCode.updateMany({
      where: { email },
      data: { expiresAt: new Date(Date.now() - 1) },
    });
    const res = await verify(email, auth.mailer.lastCodeTo(email));
    expect(await problemCode(res)).toBe('auth.code_expired');
  });

  it('쓴 번호는 만료다', async () => {
    await sendCode(ALLOWED_EMAIL);
    const code = auth.mailer.lastCodeTo(ALLOWED_EMAIL);
    expect((await verify(ALLOWED_EMAIL, code)).status).toBe(200);
    expect(await problemCode(await verify(ALLOWED_EMAIL, code))).toBe(
      'auth.code_expired',
    );
  });

  it('재발송은 60초 간격이고, 재발송하면 이전 번호는 무효다', async () => {
    const email = newEmail();
    await sendCode(email);
    const first = auth.mailer.lastCodeTo(email);
    const tooSoon = await sendCode(email);
    expect(tooSoon.status).toBe(429);
    const body = (await tooSoon.json()) as { code: string; retryAfter: number };
    expect(body.code).toBe('auth.code_rate_limited');
    expect(body.retryAfter).toBeGreaterThan(0);
    expect(body.retryAfter).toBeLessThanOrEqual(60);

    await shiftSends(email, RESEND_GAP_MS);
    expect((await sendCode(email)).status).toBe(204);
    const second = auth.mailer.lastCodeTo(email);
    if (first !== second) {
      expect(await problemCode(await verify(email, first))).toBe(
        'auth.code_invalid',
      );
    }
    expect((await verify(email, second)).status).toBe(200);
  });

  it('주소당 시간당 5회까지 보낸다', async () => {
    const email = newEmail();
    for (let i = 0; i < 5; i += 1) {
      expect((await sendCode(email)).status).toBe(204);
      await shiftSends(email, RESEND_GAP_MS);
    }
    const blocked = await sendCode(email);
    expect(blocked.status).toBe(429);
    const body = (await blocked.json()) as { retryAfter: number };
    expect(body.retryAfter).toBeGreaterThan(60);
  });

  it('IP당 시간당 20회까지 보낸다', async () => {
    for (let i = 0; i < 20; i += 1) {
      expect((await sendCode(newEmail())).status).toBe(204);
    }
    const blocked = await sendCode(newEmail());
    expect(blocked.status).toBe(429);
    expect(await problemCode(blocked)).toBe('auth.code_rate_limited');
  });

  it('발송이 실패하면 502이고, 기록을 남기지 않아 바로 다시 보낼 수 있다', async () => {
    const email = newEmail();
    auth.mailer.failNext = true;
    const failed = await sendCode(email);
    expect(failed.status).toBe(502);
    expect(await problemCode(failed)).toBe('mail.send_failed');
    expect((await sendCode(email)).status).toBe(204);
  });

  it('같은 이메일의 Google 계정이 있으면 합치지 않고 기존 수단을 안내한다 (AC-2)', async () => {
    const owner = await testDb.prisma.user.create({
      data: {
        email: ALLOWED_EMAIL,
        name: '민석',
        identities: {
          create: {
            provider: 'google',
            providerUserId: randomUUID(),
            email: ALLOWED_EMAIL,
            emailVerified: true,
          },
        },
      },
    });
    await sendCode(ALLOWED_EMAIL);
    const res = await verify(
      ALLOWED_EMAIL,
      auth.mailer.lastCodeTo(ALLOWED_EMAIL),
    );
    expect(await res.json()).toEqual({ redirectTo: '/login?notice=1' });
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
        provider: 'email',
        email: ALLOWED_EMAIL,
        existingProviders: ['google'],
      },
    });
    expect(
      await testDb.prisma.authIdentity.count({ where: { userId: owner.id } }),
    ).toBe(1);
  });

  it('초대 없음: 허용 목록 밖이면 가입하지 않는다 (AC-8)', async () => {
    const email = newEmail();
    await sendCode(email);
    const res = await verify(email, auth.mailer.lastCodeTo(email));
    expect(await res.json()).toEqual({ redirectTo: '/login?notice=1' });
    expect(await testDb.prisma.user.count({ where: { email } })).toBe(0);
  });

  it('형식이 틀리면 400 request.invalid', async () => {
    expect(await problemCode(await sendCode('not-an-email'))).toBe(
      'request.invalid',
    );
    expect(await problemCode(await verify(newEmail(), '12345'))).toBe(
      'request.invalid',
    );
  });

  /** 허용 목록 owner가 팀을 남기므로 마지막에 둔다 (beforeEach가 owner를 지우지 못함) */
  it('이메일 초대를 연 채 초대받은 주소로 가입하면 초대 수락으로 가고, 다른 주소는 가입하지 않는다 (AC-7 · K03)', async () => {
    const team = new WorkspaceFixture(testDb, auth, 'email-invite');
    await team.createOwnerTeam();
    const email = newEmail();
    const token = await team.inviteEmail(email);
    const invite = cookieHeader({ [INVITE]: token });

    const stranger = newEmail();
    await sendCode(stranger);
    const blocked = await verify(
      stranger,
      auth.mailer.lastCodeTo(stranger),
      invite,
    );
    expect(await blocked.json()).toEqual({ redirectTo: '/login?notice=1' });
    expect(cookiesOf(blocked).get(AuthCookie.Session)).toBeFalsy();
    expect(await testDb.prisma.user.count({ where: { email: stranger } })).toBe(
      0,
    );

    await sendCode(email);
    const res = await verify(email, auth.mailer.lastCodeTo(email), invite);
    expect(await res.json()).toEqual({ redirectTo: '/invite' });
    expect(cookiesOf(res).get(AuthCookie.Session)).toBeTruthy();
  });
});

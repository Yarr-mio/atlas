import { AuditAction } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  APP_ORIGIN,
  type AuthApp,
  cookiesOf,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import {
  INVITE,
  profile,
  SESSION,
  tokenOf,
  WorkspaceFixture,
} from './support/workspace-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const WS = 'acme';

let testDb: TestDatabase;
let auth: AuthApp;
let t: WorkspaceFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  t = new WorkspaceFixture(testDb, auth, WS);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('팀 만들기 (A04)', () => {
  it('허용 목록 가입은 팀 만들기로 가고, 만든 사람이 owner다', async () => {
    const signup = await t.createOwnerTeam();
    expect(signup.headers.get('location')).toBe(`${APP_ORIGIN}/w/new`);
    const list = await t.api('/workspaces', { session: t.owner });
    expect(await list.json()).toMatchObject({
      items: [{ slug: WS, name: 'Acme 팀', role: 'owner' }],
    });
  });

  it('이미 있는 주소 · 예약된 주소는 거부한다', async () => {
    const session = { session: t.owner };
    const taken = await t.post('/workspaces', session, { name: 'x', slug: WS });
    expect(taken.status).toBe(409);
    expect(await taken.json()).toMatchObject({ code: 'workspace.slug_taken' });
    const reserved = await t.post('/workspaces', session, {
      name: 'x',
      slug: 'new',
    });
    expect(reserved.status).toBe(400);
  });
});

describe('초대 수락 판정 (AC-5 · AC-6 · AC-7)', () => {
  it('이메일 일치: 초대를 연 채 가입하면 초대 수락으로 가고, 수락하면 멤버가 된다', async () => {
    const email = 'jieun@example.com';
    const token = await t.inviteEmail(email);

    const held = await t.post('/invites/hold', {}, { token });
    expect(held.status).toBe(201);
    expect(await held.json()).toMatchObject({
      workspaceName: 'Acme 팀',
      role: 'member',
      email,
    });
    expect(cookiesOf(held).get(INVITE)).toBe(token);

    const signup = await t.signInWith(
      'github',
      profile('JIEUN@example.com'),
      token,
    );
    expect(signup.headers.get('location')).toBe(`${APP_ORIGIN}/invite`);
    const session = cookiesOf(signup).get(SESSION) ?? '';

    const cookies = { session, invite: token };
    const accepted = await t.post('/invites/current/accept', cookies);
    expect(accepted.status).toBe(201);
    expect(await accepted.json()).toEqual({ workspaceSlug: WS });
    expect(cookiesOf(accepted).get(INVITE)).toBe('');
    expect(await t.memberRole(email)).toBe('member');
    expect(await t.auditActions()).toContain(AuditAction.InviteAccept);

    const again = await t.post('/invites/current/accept', cookies);
    expect(await again.json()).toEqual({ workspaceSlug: WS });
  });

  it('이메일 불일치 가입: 계정을 만들지 않고 K03 안내를 남긴다 (제품 판단 1)', async () => {
    const invited = 'mina@example.com';
    const stranger = 'stranger@example.com';
    const token = await t.inviteEmail(invited);

    const res = await t.signInWith('google', profile(stranger), token);
    expect(res.headers.get('location')).toBe(`${APP_ORIGIN}/login?notice=1`);
    expect(cookiesOf(res).get(SESSION)).toBeFalsy();
    expect(await t.userCount(stranger)).toBe(0);
    expect(await t.notice(res)).toEqual({
      notice: {
        reason: 'invite_email_mismatch',
        provider: 'google',
        email: stranger,
        existingProviders: [],
        invitedEmail: invited,
      },
    });

    const github = await t.signInWith('github', profile(stranger), token);
    expect(github.headers.get('location')).toBe(`${APP_ORIGIN}/login?notice=1`);
    expect(await t.userCount(stranger)).toBe(0);
  });

  it('초대 링크 가입: 아무 주소로나 가입하고 수락한다 (AC-6)', async () => {
    const created = await t.post(
      `/workspaces/${WS}/invite-links`,
      { session: t.owner },
      { role: 'member', expiresInDays: 7, maxUses: null },
    );
    const token = tokenOf(((await created.json()) as { url: string }).url);
    const email = 'anyone@example.com';

    const signup = await t.signInWith('github', profile(email), token);
    expect(signup.headers.get('location')).toBe(`${APP_ORIGIN}/invite`);
    const session = cookiesOf(signup).get(SESSION) ?? '';
    const accepted = await t.post('/invites/current/accept', {
      session,
      invite: token,
    });
    expect(accepted.status).toBe(201);
    expect(await t.memberRole(email)).toBe('member');
  });

  it('초대 없는 가입은 여전히 막힌다 (AC-8)', async () => {
    const res = await t.signInWith('google', profile('stranger@example.com'));
    expect(res.headers.get('location')).toBe(`${APP_ORIGIN}/login?notice=1`);
  });

  it('이메일 불일치: 수락을 거부하고 멤버로 넣지 않는다 (K03)', async () => {
    const token = await t.inviteEmail('partner@example.com');
    const session = await t.createUser('partner.dev@gmail.com');
    const res = await t.post('/invites/current/accept', {
      session,
      invite: token,
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: 'invite.email_mismatch' });
    expect(await t.memberRole('partner.dev@gmail.com')).toBeUndefined();
  });

  it('만료: 열기 · 수락 모두 invite.expired', async () => {
    const email = 'late@example.com';
    const token = await t.inviteEmail(email);
    await t.expireInvites(email);
    const held = await t.post('/invites/hold', {}, { token });
    expect(held.status).toBe(410);
    expect(await held.json()).toMatchObject({ code: 'invite.expired' });
    expect(cookiesOf(held).has(INVITE)).toBe(false);

    const session = await t.createUser(email);
    const res = await t.post('/invites/current/accept', {
      session,
      invite: token,
    });
    expect(res.status).toBe(410);
    expect(await t.memberRole(email)).toBeUndefined();
  });

  it('재발송: 이전 토큰은 무효, 새 토큰으로 수락한다', async () => {
    const email = 'resend@example.com';
    const first = await t.inviteEmail(email);
    const id = await t.pendingInviteId(email);
    const resent = await t.post(`/workspaces/${WS}/invites/${id}/resend`, {
      session: t.owner,
    });
    expect(resent.status).toBe(204);
    const second = t.lastMailToken();
    expect(second).not.toBe(first);

    const old = await t.post('/invites/hold', {}, { token: first });
    expect(old.status).toBe(410);
    expect(await old.json()).toMatchObject({ code: 'invite.invalid' });

    const session = await t.createUser(email);
    const res = await t.post('/invites/current/accept', {
      session,
      invite: second,
    });
    expect(res.status).toBe(201);
    expect(await t.memberRole(email)).toBe('member');
  });

  it('초대 링크: 이메일과 상관없이 최대 사용 횟수까지 들어오고, 끄면 기록된다', async () => {
    const created = await t.post(
      `/workspaces/${WS}/invite-links`,
      { session: t.owner },
      { role: 'admin', expiresInDays: 7, maxUses: 1 },
    );
    expect(created.status).toBe(201);
    const { url, link } = (await created.json()) as {
      url: string;
      link: { id: string };
    };
    const token = tokenOf(url);

    const first = await t.createUser('link1@example.com');
    const ok = await t.post('/invites/current/accept', {
      session: first,
      invite: token,
    });
    expect(ok.status).toBe(201);
    expect(await t.memberRole('link1@example.com')).toBe('admin');

    const second = await t.createUser('link2@example.com');
    const full = await t.post('/invites/current/accept', {
      session: second,
      invite: token,
    });
    expect(full.status).toBe(410);
    expect(await full.json()).toMatchObject({ code: 'invite.invalid' });

    const off = await t.api(
      `/workspaces/${WS}/invites/${link.id}`,
      { session: t.owner },
      { method: 'DELETE' },
    );
    expect(off.status).toBe(204);
    expect(await t.auditActions()).toEqual(
      expect.arrayContaining([
        AuditAction.InviteLinkCreate,
        AuditAction.InviteLinkRevoke,
      ]),
    );
  });
});

describe('초대 메일 (F19)', () => {
  it('초대 · 다시 보내기마다 그 주소로 메일을 보내고, 메일의 링크로 초대 수락(A03)을 연다', async () => {
    const email = 'mail@example.com';
    const before = auth.mailer.sent.length;
    const token = await t.inviteEmail(email);
    const created = auth.mailer.sent.slice(before);
    expect(created).toHaveLength(1);
    expect(created[0]?.to).toBe(email);
    expect(created[0]?.subject).toMatch(/에 초대했습니다$/);
    expect(created[0]?.text).toContain('팀: Acme 팀');
    expect(created[0]?.text).toContain('팀 역할: member');

    const held = await t.post('/invites/hold', {}, { token });
    expect(held.status).toBe(201);
    expect(await held.json()).toMatchObject({
      workspaceName: 'Acme 팀',
      email,
    });

    const resent = await t.post(
      `/workspaces/${WS}/invites/${await t.pendingInviteId(email)}/resend`,
      { session: t.owner },
    );
    expect(resent.status).toBe(204);
    expect(auth.mailer.sent.slice(before)).toHaveLength(2);
    expect(auth.mailer.sent.at(-1)?.to).toBe(email);
    expect(t.lastMailToken()).not.toBe(token);
  });

  it('발송이 실패하면 mail.send_failed로 알리고, 남은 초대는 다시 보낼 수 있다', async () => {
    const email = 'bounce@example.com';
    auth.mailer.failNext = true;
    const res = await t.post(
      `/workspaces/${WS}/invites`,
      { session: t.owner },
      { emails: [email], role: 'member' },
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ code: 'mail.send_failed' });

    const id = await t.pendingInviteId(email);
    expect(id).not.toBe('');
    const resent = await t.post(`/workspaces/${WS}/invites/${id}/resend`, {
      session: t.owner,
    });
    expect(resent.status).toBe(204);
    expect(auth.mailer.sent.at(-1)?.to).toBe(email);
  });
});

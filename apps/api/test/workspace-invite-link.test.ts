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
  profile,
  SESSION,
  tokenOf,
  WorkspaceFixture,
} from './support/workspace-fixture.ts';
import { untilLockWaiters } from './support/lock-wait.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const WS = 'acme';
const GUESTS = 4;

let testDb: TestDatabase;
let auth: AuthApp;
let t: WorkspaceFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  t = new WorkspaceFixture(testDb, auth, WS);
  await t.createOwnerTeam();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('초대 링크 복사 (F05 · W2-D5)', () => {
  it('F05 목록의 링크는 만든 링크와 같고, 복사한 링크로 수락된다', async () => {
    const created = await t.createLink();
    const listed = await t.listedLink(created.link.id);
    expect(listed?.url).toBe(created.url);

    const email = 'copied@example.com';
    const token = tokenOf(listed?.url ?? '');
    const signup = await t.signInWith('github', profile(email), token);
    expect(signup.headers.get('location')).toBe(`${APP_ORIGIN}/invite`);
    const accepted = await t.post('/invites/current/accept', {
      session: cookiesOf(signup).get(SESSION) ?? '',
      invite: token,
    });
    expect(accepted.status).toBe(201);
    expect(await t.memberRole(email)).toBe('member');
  });

  it('DB에는 평문 토큰이 없다(링크는 해시 + 암호문, 이메일 초대는 해시만)', async () => {
    const { url, link } = await t.createLink();
    const linkToken = tokenOf(url);
    const emailToken = await t.inviteEmail('plain@example.com');

    const rows = await t.rawInviteRows();
    expect(rows).not.toContain(linkToken);
    expect(rows).not.toContain(emailToken);
    expect((await t.inviteRow(link.id)).tokenCiphertext).not.toBeNull();
    const emailId = await t.pendingInviteId('plain@example.com');
    expect((await t.inviteRow(emailId)).tokenCiphertext).toBeNull();
  });

  it('암호문이 없는 옛 링크는 복사할 수 없지만 수락은 된다', async () => {
    const { url, link } = await t.createLink();
    await t.dropLinkCiphertext(link.id);
    expect((await t.listedLink(link.id))?.url).toBeNull();

    const session = await t.createUser('legacy@example.com');
    const accepted = await t.post('/invites/current/accept', {
      session,
      invite: tokenOf(url),
    });
    expect(accepted.status).toBe(201);
    expect(await t.memberRole('legacy@example.com')).toBe('member');
  });

  it('1회용 링크를 여러 명이 동시에 수락하면 한 명만 들어온다', async () => {
    const { url, link } = await t.createLink(1);
    const emails = Array.from(
      { length: GUESTS },
      (_, index) => `guest${index}@example.com`,
    );
    const sessions = await Promise.all(
      emails.map((email) => t.createUser(email)),
    );
    // 모두 아직 쓰지 않은 초대를 읽고 초대 행 잠금 앞에 모인 뒤에 풀어 준다
    const { accepting } = await testDb.prisma.$transaction(async (tx) => {
      await tx.workspaceInvite.update({
        where: { id: link.id },
        data: { useCount: 0 },
      });
      const accepts = sessions.map((session) =>
        t.post('/invites/current/accept', { session, invite: tokenOf(url) }),
      );
      await untilLockWaiters(testDb, GUESTS);
      return { accepting: accepts };
    });
    const responses = await Promise.all(accepting);

    const rejected = responses.filter(({ status }) => status !== 201);
    expect(rejected).toHaveLength(GUESTS - 1);
    for (const response of rejected) {
      expect(response.status).toBe(410);
      expect(await response.json()).toMatchObject({ code: 'invite.invalid' });
    }
    const roles = await Promise.all(emails.map((email) => t.memberRole(email)));
    expect(roles.filter(Boolean)).toEqual(['member']);
    expect((await t.inviteRow(link.id)).useCount).toBe(1);
  });

  it('링크를 끄면 암호문도 지운다', async () => {
    const { link } = await t.createLink();
    const off = await t.api(
      `/workspaces/${WS}/invites/${link.id}`,
      { session: t.owner },
      { method: 'DELETE' },
    );
    expect(off.status).toBe(204);
    expect((await t.inviteRow(link.id)).tokenCiphertext).toBeNull();
  });
});

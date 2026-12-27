import { type AuditEntry, AuditAction } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ALLOWED_EMAIL,
  type AuthApp,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { WorkspaceFixture } from './support/workspace-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const WS = 'acme';
const MEMBER_EMAIL = 'plain@example.com';
const PROMOTED_EMAIL = 'jieun@example.com';

let testDb: TestDatabase;
let auth: AuthApp;
let t: WorkspaceFixture;
let member: string;
let outsider: string;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  t = new WorkspaceFixture(testDb, auth, WS);
  await t.createOwnerTeam();
  member = await t.joinByInvite(MEMBER_EMAIL);
  await t.joinByInvite(PROMOTED_EMAIL);
  outsider = await t.createUser('outsider@example.com');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

function asMember(method: string, path: string, body?: unknown) {
  return t.api(
    `/workspaces/${WS}${path}`,
    { session: member },
    { method, body: body === undefined ? undefined : JSON.stringify(body) },
  );
}

describe('역할별 can() 거부', () => {
  it('member는 초대 · 역할 변경 · 감사 로그 · 지침 저장 · 팀 이름을 못 한다', async () => {
    const someone = await t.userId(PROMOTED_EMAIL);
    const denied = await Promise.all([
      asMember('POST', '/invites', {
        emails: ['x@example.com'],
        role: 'member',
      }),
      asMember('GET', '/invites'),
      asMember('POST', '/invite-links', {
        role: 'member',
        expiresInDays: 1,
        maxUses: null,
      }),
      asMember('PATCH', `/members/${someone}`, { role: 'admin' }),
      asMember('DELETE', `/members/${someone}`),
      asMember('GET', '/audit-logs'),
      asMember('PUT', '/agent-guide', { content: '# 지침' }),
      asMember('PATCH', '', { name: '탈취' }),
    ]);
    for (const res of denied) {
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ code: 'auth.forbidden' });
    }
  });

  it('member는 초대를 다시 보내지 못한다: 메일이 나가지 않고 받은 링크도 그대로다', async () => {
    const email = 'waiting@example.com';
    await t.inviteEmail(email);
    const id = await t.pendingInviteId(email);
    const before = await t.inviteRow(id);
    const sent = auth.mailer.sent.length;

    const res = await asMember('POST', `/invites/${id}/resend`);

    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: 'auth.forbidden' });
    expect(auth.mailer.sent).toHaveLength(sent);
    expect(await t.inviteRow(id)).toEqual(before);
  });

  it('member는 멤버 목록 · 지침을 읽는다', async () => {
    expect((await asMember('GET', '/members')).status).toBe(200);
    expect((await asMember('GET', '/agent-guide')).status).toBe(200);
  });

  it('팀 밖 사람에게는 팀이 없는 것처럼 404', async () => {
    const res = await t.api(`/workspaces/${WS}/members`, {
      session: outsider,
    });
    expect(res.status).toBe(404);
  });
});

describe('감사 로그 기록 (B-7)', () => {
  it('역할 변경 · 내보내기 · 지침 저장 · 초대가 기록되고 owner는 조회한다', async () => {
    const owner = { session: t.owner };
    const target = await t.userId(PROMOTED_EMAIL);
    const memberPath = `/workspaces/${WS}/members/${target}`;
    const promote = await t.api(memberPath, owner, {
      method: 'PATCH',
      body: JSON.stringify({ role: 'admin' }),
    });
    expect(promote.status).toBe(204);
    expect(await t.memberRole(PROMOTED_EMAIL)).toBe('admin');

    const guide = await t.api(`/workspaces/${WS}/agent-guide`, owner, {
      method: 'PUT',
      body: JSON.stringify({ content: '## 작업 시작' }),
    });
    expect(await guide.json()).toMatchObject({ content: '## 작업 시작' });

    const kick = await t.api(memberPath, owner, { method: 'DELETE' });
    expect(kick.status).toBe(204);
    expect(await t.memberRole(PROMOTED_EMAIL)).toBeUndefined();

    const logs = await t.api(`/workspaces/${WS}/audit-logs`, owner);
    const { items } = (await logs.json()) as { items: AuditEntry[] };
    expect(items.map((item) => item.action)).toEqual(
      expect.arrayContaining([
        AuditAction.MemberRoleChange,
        AuditAction.MemberRemove,
        AuditAction.AgentGuideUpdate,
        AuditAction.InviteCreate,
        AuditAction.InviteAccept,
      ]),
    );
    const roleChange = items.find(
      (item) => item.action === AuditAction.MemberRoleChange,
    );
    expect(roleChange).toMatchObject({ targetLabel: 'jieun: member → admin' });
  });

  it('owner는 역할 변경 · 내보내기 대상이 아니다', async () => {
    const ownerId = await t.userId(ALLOWED_EMAIL);
    const res = await t.api(
      `/workspaces/${WS}/members/${ownerId}`,
      { session: t.owner },
      { method: 'DELETE' },
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ code: 'member.owner_locked' });
  });
});

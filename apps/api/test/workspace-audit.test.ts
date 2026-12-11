import { AuditAction, type AuditList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { WorkspaceFixture } from './support/workspace-fixture.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const WS = 'acme';
const ADMIN_EMAIL = 'jieun@example.com';
const MEMBER_EMAIL = 'plain@example.com';
const BATCH_EMAILS = ['a@example.com', 'b@example.com', 'c@example.com'];
const PAGE_SIZE = 2;
const OLD_AT = '2026-01-10T09:00:00.000Z';
const OLD_LABEL = '1월 기록';

let testDb: TestDatabase;
let auth: AuthApp;
let t: WorkspaceFixture;
let admin: string;
let member: string;

async function join(email: string): Promise<string> {
  const session = await t.createUser(email);
  const invite = await t.inviteEmail(email);
  await t.post('/invites/current/accept', { session, invite });
  return session;
}

async function auditLogs(
  query: Record<string, string>,
  session = t.owner,
): Promise<Response> {
  const search = new URLSearchParams(query).toString();
  return t.api(`/workspaces/${WS}/audit-logs?${search}`, { session });
}

async function auditPage(query: Record<string, string>): Promise<AuditList> {
  const res = await auditLogs(query);
  expect(res.status).toBe(200);
  return (await res.json()) as AuditList;
}

/** 커서를 따라 끝까지 읽는다 */
async function allPages(query: Record<string, string>): Promise<AuditList> {
  const items: AuditList['items'] = [];
  let cursor: string | null = null;
  do {
    const page = await auditPage(
      cursor === null ? query : { ...query, cursor },
    );
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return { items, nextCursor: null };
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  t = new WorkspaceFixture(testDb, auth, WS);
  await t.createOwnerTeam();
  admin = await join(ADMIN_EMAIL);
  member = await join(MEMBER_EMAIL);
  const promote = await t.api(
    `/workspaces/${WS}/members/${await t.userId(ADMIN_EMAIL)}`,
    { session: t.owner },
    { method: 'PATCH', body: JSON.stringify({ role: 'admin' }) },
  );
  expect(promote.status).toBe(204);
  // 한 트랜잭션에서 남아 created_at이 같은 기록 3개
  const batch = await t.post(
    `/workspaces/${WS}/invites`,
    { session: admin },
    { emails: BATCH_EMAILS, role: 'member' },
  );
  expect(batch.status).toBe(204);
  const workspace = await testDb.prisma.workspace.findUniqueOrThrow({
    where: { slug: WS },
  });
  await testDb.prisma.auditLog.create({
    data: {
      workspaceId: workspace.id,
      actorUserId: null,
      action: AuditAction.InviteRevoke,
      targetType: 'invite',
      targetLabel: OLD_LABEL,
      createdAt: new Date(OLD_AT),
    },
  });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('감사 로그 조회 권한', () => {
  it('owner · admin은 읽고 member는 403', async () => {
    expect((await auditLogs({})).status).toBe(200);
    expect((await auditLogs({}, admin)).status).toBe(200);
    const denied = await auditLogs(
      { action: AuditAction.InviteCreate },
      member,
    );
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ code: 'auth.forbidden' });
  });
});

describe('감사 로그 필터 (F07)', () => {
  it('사람: 그 사람이 한 기록만', async () => {
    const { items } = await allPages({ actor: await t.userId(ADMIN_EMAIL) });
    expect(items.map((item) => item.action).sort()).toEqual(
      [
        AuditAction.InviteAccept,
        ...BATCH_EMAILS.map(() => AuditAction.InviteCreate),
      ].sort(),
    );
    expect(new Set(items.map((item) => item.actorName))).toEqual(
      new Set(['jieun']),
    );
  });

  it('동작: 그 동작만', async () => {
    const { items } = await allPages({ action: AuditAction.InviteAccept });
    expect(items).toHaveLength(2);
    expect(
      items.every((item) => item.action === AuditAction.InviteAccept),
    ).toBe(true);
  });

  it('기간: from 이상 · to 미만', async () => {
    const old = await allPages({
      from: '2026-01-10T00:00:00.000Z',
      to: '2026-01-11T00:00:00.000Z',
    });
    expect(old.items.map((item) => item.targetLabel)).toEqual([OLD_LABEL]);
    expect(old.items[0]).toMatchObject({ actorName: null, at: OLD_AT });

    const exclusiveTo = await allPages({ to: OLD_AT });
    expect(exclusiveTo.items).toEqual([]);

    const recent = await allPages({ from: '2026-01-11T00:00:00.000Z' });
    expect(recent.items.map((item) => item.targetLabel)).not.toContain(
      OLD_LABEL,
    );
  });

  it('조건을 함께 걸면 모두 맞는 기록만', async () => {
    const accepted = await allPages({
      actor: await t.userId(ADMIN_EMAIL),
      action: AuditAction.InviteAccept,
    });
    expect(accepted.items.map((item) => item.targetLabel)).toEqual([
      `${ADMIN_EMAIL} · member`,
    ]);

    const none = await allPages({
      actor: await t.userId(MEMBER_EMAIL),
      action: AuditAction.InviteCreate,
    });
    expect(none.items).toEqual([]);
  });
});

describe('감사 로그 커서 페이지네이션 (R-3)', () => {
  it('limit씩 끝까지 따라가면 빠짐 · 겹침 없이 최신순 전체', async () => {
    const whole = await auditPage({ limit: '200' });
    expect(whole.nextCursor).toBeNull();

    const first = await auditPage({ limit: String(PAGE_SIZE) });
    expect(first.items).toHaveLength(PAGE_SIZE);
    expect(first.nextCursor).not.toBeNull();

    const paged = await allPages({ limit: String(PAGE_SIZE) });
    expect(paged.items.map((item) => item.id)).toEqual(
      whole.items.map((item) => item.id),
    );
    const times = paged.items.map((item) => item.at);
    expect(times).toEqual([...times].sort().reverse());
  });

  it('필터와 함께: 같은 시각의 기록도 쪽마다 하나씩 빠짐없이', async () => {
    const paged = await allPages({
      action: AuditAction.InviteCreate,
      actor: await t.userId(ADMIN_EMAIL),
      limit: '1',
    });
    expect(new Set(paged.items.map((item) => item.id)).size).toBe(
      BATCH_EMAILS.length,
    );
  });

  it('잘못된 조건은 400 request.invalid', async () => {
    const invalid = await Promise.all([
      auditLogs({ cursor: 'garbage' }),
      auditLogs({ action: 'member.unknown' }),
      auditLogs({ actor: 'not-a-uuid' }),
      auditLogs({ from: '2026-13-01' }),
      auditLogs({ limit: '201' }),
      auditLogs({ limit: '0' }),
    ]);
    for (const res of invalid) {
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ code: 'request.invalid' });
    }
  });
});

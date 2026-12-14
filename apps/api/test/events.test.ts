import { SseEntity, type SseEvent } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { SseReader } from './support/sse-reader.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { WorkspaceFixture } from './support/workspace-fixture.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const WS = 'acme';
const OTHER_WS = 'other';
const MEMBER_EMAIL = 'plain@example.com';
const LEAVER_EMAIL = 'leaver@example.com';
const OK = 200;
const NOT_FOUND = 404;

let testDb: TestDatabase;
let auth: AuthApp;
let t: WorkspaceFixture;
let member: string;
const open: SseReader[] = [];

async function join(email: string): Promise<string> {
  const session = await t.createUser(email);
  const invite = await t.inviteEmail(email);
  await t.post('/invites/current/accept', { session, invite });
  return session;
}

async function connect(ws: string, session: string): Promise<SseReader> {
  const res = await t.api(`/workspaces/${ws}/events`, { session });
  expect(res.status).toBe(OK);
  expect(res.headers.get('content-type')).toContain('text/event-stream');
  const reader = new SseReader(res);
  open.push(reader);
  return reader;
}

function rename(ws: string, name: string) {
  return t.api(
    `/workspaces/${ws}`,
    { session: t.owner },
    { method: 'PATCH', body: JSON.stringify({ name }) },
  );
}

const isEntity = (entity: SseEntity) => (event: SseEvent) =>
  event.entity === entity;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  t = new WorkspaceFixture(testDb, auth, WS);
  await t.createOwnerTeam();
  member = await join(MEMBER_EMAIL);
  const other = await t.post(
    '/workspaces',
    { session: t.owner },
    { name: 'Other 팀', slug: OTHER_WS },
  );
  expect(other.status).toBe(201);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all(open.map((reader) => reader.cancel()));
  await auth.app.close();
  await testDb.stop();
});

describe('GET /workspaces/:ws/events', () => {
  it('팀이 아닌 사람은 404', async () => {
    const outsider = await t.createUser('outsider@example.com');
    const res = await t.api(`/workspaces/${WS}/events`, { session: outsider });
    expect(res.status).toBe(NOT_FOUND);
  });

  it('팀 쓰기 하나 → 같은 팀 연결은 받고 다른 팀 연결은 못 받는다', async () => {
    const ownerStream = await connect(WS, t.owner);
    const memberStream = await connect(WS, member);
    const otherStream = await connect(OTHER_WS, t.owner);

    expect((await rename(WS, 'Acme 새 이름')).status).toBe(OK);
    const workspaceId = (
      await testDb.prisma.workspace.findUniqueOrThrow({ where: { slug: WS } })
    ).id;
    for (const stream of [ownerStream, memberStream]) {
      const { found } = await stream.until(isEntity(SseEntity.enum.workspace));
      expect(found).toMatchObject({
        entity: SseEntity.enum.workspace,
        op: 'updated',
        id: workspaceId,
        workspaceId,
      });
    }

    // 다른 팀 쓰기를 표지로 삼는다: 순서가 지켜지므로 그 앞에 acme 이벤트가 없어야 한다
    expect((await rename(OTHER_WS, 'Other 새 이름')).status).toBe(OK);
    const { found, before } = await otherStream.until(
      isEntity(SseEntity.enum.workspace),
    );
    expect(found.workspaceId).not.toBe(workspaceId);
    expect(before).toEqual([]);
  });

  it('감사 로그 이벤트는 owner만 받고 member는 못 받는다', async () => {
    const ownerStream = await connect(WS, t.owner);
    const memberStream = await connect(WS, member);
    const saved = await t.api(
      `/workspaces/${WS}/agent-guide`,
      { session: t.owner },
      { method: 'PUT', body: JSON.stringify({ content: '# 지침' }) },
    );
    expect(saved.status).toBe(OK);

    await ownerStream.until(isEntity(SseEntity.enum.workspace_agent_guide));
    await ownerStream.until(isEntity(SseEntity.enum.audit_log));

    await memberStream.until(isEntity(SseEntity.enum.workspace_agent_guide));
    expect((await rename(WS, 'Acme 표지')).status).toBe(OK);
    const { before } = await memberStream.until(
      isEntity(SseEntity.enum.workspace),
    );
    expect(before.map((event) => event.entity)).not.toContain(
      SseEntity.enum.audit_log,
    );
  });

  it('내보낸 사람의 스트림은 닫히고 다시 열면 404', async () => {
    const leaver = await join(LEAVER_EMAIL);
    const leaverStream = await connect(WS, leaver);
    const ownerStream = await connect(WS, t.owner);
    const removed = await t.api(
      `/workspaces/${WS}/members/${await t.userId(LEAVER_EMAIL)}`,
      { session: t.owner },
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(204);

    const { found } = await ownerStream.until(
      isEntity(SseEntity.enum.membership),
    );
    expect(found.op).toBe('deleted');
    await leaverStream.closed();
    expect(leaverStream.ended).toBe(true);
    const again = await t.api(`/workspaces/${WS}/events`, { session: leaver });
    expect(again.status).toBe(NOT_FOUND);
  });
});

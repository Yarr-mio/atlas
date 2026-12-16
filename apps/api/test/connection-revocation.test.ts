import { insertItem, selectItems } from '@polaris/doc-model';
import { COLLAB_PATH, SseEntity } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CollabServer } from '@/collab/collab.server.ts';
import { sha256Hex } from '@/common/crypto/token.ts';
import type { WorkspaceRole } from '@/infra/prisma/index.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import {
  type AuthApp,
  cookieHeader,
  startAuthApp,
} from './support/auth-app.ts';
import {
  type CollabClient,
  connect,
  denialOf,
  waitFor,
} from './support/collab-client.ts';
import { SseReader } from './support/sse-reader.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
/** 테스트 기본 시간 제한(5초)보다 짧게 */
const UPGRADE_TIMEOUT_MS = 2_000;
const OK = 200;
const NO_CONTENT = 204;
const UNAUTHORIZED = 401;
const NOT_FOUND = 404;

interface Team {
  id: string;
  slug: string;
  documentId: string;
}

interface Session {
  id: string;
  cookie: string;
}

let testDb: TestDatabase;
let auth: AuthApp;
let teamA: Team;
let teamB: Team;
let adminA: Session;
let adminB: Session;
const opened: CollabClient[] = [];
const streams: SseReader[] = [];

async function newTeam(): Promise<Team> {
  const slug = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug, name: slug },
  });
  const tenant = testDb.db.tenant(workspace.id);
  const project = await tenant.project.create({
    data: { workspaceId: workspace.id, key: 'K', name: 'P' },
  });
  const document = await tenant.document.create({
    data: { workspaceId: workspace.id, projectId: project.id, type: 'prd' },
  });
  return { id: workspace.id, slug, documentId: document.id };
}

async function newUser(): Promise<string> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '팀원' },
  });
  return user.id;
}

async function signIn(userId: string): Promise<Session> {
  const token = await auth.app.get(SessionService).create(userId, null);
  const session = await testDb.db.global.session.findUniqueOrThrow({
    where: { idHash: sha256Hex(token) },
  });
  return {
    id: session.id,
    cookie: cookieHeader({ [AuthCookie.Session]: token }),
  };
}

async function join(
  team: Team,
  userId: string,
  role: WorkspaceRole,
): Promise<void> {
  await testDb.db.tenant(team.id).workspaceMember.create({
    data: { workspaceId: team.id, userId, role },
  });
}

async function newMember(...teams: Team[]): Promise<string> {
  const userId = await newUser();
  for (const team of teams) {
    await join(team, userId, 'member');
  }
  return userId;
}

async function openDoc(team: Team, session: Session): Promise<CollabClient> {
  const client = await connect(auth.baseUrl, team.documentId, session.cookie);
  opened.push(client);
  return client;
}

function events(team: Team, session: Session): Promise<Response> {
  return fetch(`${auth.baseUrl}/workspaces/${team.slug}/events`, {
    headers: { cookie: session.cookie },
  });
}

async function openStream(team: Team, session: Session): Promise<SseReader> {
  const res = await events(team, session);
  expect(res.status).toBe(OK);
  const reader = new SseReader(res);
  streams.push(reader);
  return reader;
}

function call(
  path: string,
  session: Session,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${auth.baseUrl}${path}`, {
    ...init,
    headers: { cookie: session.cookie, 'content-type': 'application/json' },
  });
}

/** 서버 쪽 문서에 그 사람의 연결이 남았나 */
function connectedUsers(team: Team): string[] {
  const document = auth.app
    .get(CollabServer)
    .hocuspocus.documents.get(team.documentId);
  return (document?.getConnections() ?? []).map(
    (connection) => (connection.context as { userId: string }).userId,
  );
}

/** 다른 사람의 편집이 이 연결에 들어오면 살아 있는 연결이다 */
async function expectAlive(client: CollabClient, team: Team, by: Session) {
  const writer = await openDoc(team, by);
  const id = randomUUID();
  insertItem(writer.doc, { id, fields: { title: '살아 있나' } });
  await waitFor(() => selectItems(client.doc).some((item) => item.id === id));
  expect(client.closes).toEqual([]);
}

/** 팀 이름을 바꿔 그 팀 스트림이 이벤트를 받는지 본다 */
async function expectStreamAlive(stream: SseReader, team: Team, by: Session) {
  const renamed = await call(`/workspaces/${team.slug}`, by, {
    method: 'PATCH',
    body: JSON.stringify({ name: `이름 ${randomUUID().slice(0, 4)}` }),
  });
  expect(renamed.status).toBe(OK);
  await stream.until((event) => event.entity === SseEntity.enum.workspace);
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  [teamA, teamB] = await Promise.all([newTeam(), newTeam()]);
  const adminUser = await newUser();
  await join(teamA, adminUser, 'admin');
  await join(teamB, adminUser, 'admin');
  [adminA, adminB] = await Promise.all([signIn(adminUser), signIn(adminUser)]);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  opened.forEach((client) => client.close());
  await Promise.all(streams.map((stream) => stream.cancel()));
  await auth.app.close();
  await testDb.stop();
});

describe('멤버 제거 · 역할 변경 → 그 팀 연결을 닫는다 (리뷰 #8 · #9)', () => {
  it('제거하면 그 팀 협업 · SSE 연결이 닫히고 다시 연결은 거절, 다른 팀 연결은 그대로', async () => {
    const userId = await newMember(teamA, teamB);
    const session = await signIn(userId);
    const docA = await openDoc(teamA, session);
    const docB = await openDoc(teamB, session);
    const streamA = await openStream(teamA, session);
    const streamB = await openStream(teamB, session);

    const removed = await call(
      `/workspaces/${teamA.slug}/members/${userId}`,
      adminA,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);

    await waitFor(() => docA.closes.length > 0);
    expect(connectedUsers(teamA)).not.toContain(userId);
    await streamA.closed();
    expect(streamA.ended).toBe(true);
    expect(await denialOf(auth.baseUrl, teamA.documentId, session.cookie)).toBe(
      'not_found',
    );
    expect((await events(teamA, session)).status).toBe(NOT_FOUND);

    await expectAlive(docB, teamB, adminB);
    await expectStreamAlive(streamB, teamB, adminB);
  });

  it('역할을 바꾸면 그 팀 연결이 닫히고 다시 연결하면 새 역할로 붙는다', async () => {
    const userId = await newMember(teamA);
    const session = await signIn(userId);
    const docA = await openDoc(teamA, session);
    const streamA = await openStream(teamA, session);

    const changed = await call(
      `/workspaces/${teamA.slug}/members/${userId}`,
      adminA,
      { method: 'PATCH', body: JSON.stringify({ role: 'admin' }) },
    );
    expect(changed.status).toBe(NO_CONTENT);

    await waitFor(() => docA.closes.length > 0);
    await streamA.closed();
    const again = await openDoc(teamA, session);
    expect(again.closes).toEqual([]);
    await openStream(teamA, session);
  });
});

describe('세션 끊기 · 로그아웃 → 그 세션의 연결을 닫는다 (리뷰 #8)', () => {
  it('기기 하나를 끊으면 그 세션 연결만 닫히고 다시 연결은 거절, 다른 세션은 그대로', async () => {
    const userId = await newMember(teamA);
    const [phone, laptop] = await Promise.all([signIn(userId), signIn(userId)]);
    const phoneDoc = await openDoc(teamA, phone);
    const phoneStream = await openStream(teamA, phone);
    const laptopDoc = await openDoc(teamA, laptop);
    const laptopStream = await openStream(teamA, laptop);

    const revoked = await call(`/me/sessions/${phone.id}`, laptop, {
      method: 'DELETE',
    });
    expect(revoked.status).toBe(NO_CONTENT);

    await waitFor(() => phoneDoc.closes.length > 0);
    await phoneStream.closed();
    expect(await denialOf(auth.baseUrl, teamA.documentId, phone.cookie)).toBe(
      'unauthenticated',
    );
    expect((await events(teamA, phone)).status).toBe(UNAUTHORIZED);

    await expectAlive(laptopDoc, teamA, adminA);
    await expectStreamAlive(laptopStream, teamA, adminA);
  });

  it('다른 모든 기기를 끊으면 지금 세션만 남는다', async () => {
    const userId = await newMember(teamA);
    const [phone, laptop] = await Promise.all([signIn(userId), signIn(userId)]);
    const phoneDoc = await openDoc(teamA, phone);
    const laptopDoc = await openDoc(teamA, laptop);

    const revoked = await call('/me/sessions', laptop, { method: 'DELETE' });
    expect(revoked.status).toBe(NO_CONTENT);

    await waitFor(() => phoneDoc.closes.length > 0);
    await expectAlive(laptopDoc, teamA, adminA);
  });

  it('로그아웃하면 그 세션의 협업 · SSE 연결이 닫히고 다시 연결은 거절', async () => {
    const userId = await newMember(teamA);
    const session = await signIn(userId);
    const doc = await openDoc(teamA, session);
    const stream = await openStream(teamA, session);

    const loggedOut = await call('/auth/logout', session, { method: 'POST' });
    expect(loggedOut.status).toBe(NO_CONTENT);

    await waitFor(() => doc.closes.length > 0);
    await stream.closed();
    expect(await denialOf(auth.baseUrl, teamA.documentId, session.cookie)).toBe(
      'unauthenticated',
    );
  });
});

describe('협업 업그레이드 훅 (리뷰 #10)', () => {
  it('협업 경로가 아닌 업그레이드 요청은 바로 닫는다', async () => {
    const url = `${auth.baseUrl.replace(/^http/, 'ws')}/not${COLLAB_PATH}`;
    const outcome = await new Promise<string>((resolve) => {
      const socket = new WebSocket(url);
      const timer = setTimeout(() => {
        socket.close();
        resolve('timeout');
      }, UPGRADE_TIMEOUT_MS);
      socket.addEventListener('error', () => {
        clearTimeout(timer);
        resolve('error');
      });
    });
    expect(outcome).toBe('error');
  });

  it('앱을 내리면 업그레이드 리스너를 뗀다', async () => {
    const second = await startAuthApp(testDb.databaseUrl);
    const http = second.app.getHttpServer() as HttpServer;
    expect(http.listenerCount('upgrade')).toBe(1);
    await second.app.close();
    expect(http.listenerCount('upgrade')).toBe(0);
  });
});

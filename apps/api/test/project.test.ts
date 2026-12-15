import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { WorkspaceRole } from '@/infra/prisma/index.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import {
  type AuthApp,
  cookieHeader,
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
let ws: string;
let memberCookie: string;
let outsiderCookie: string;

async function signedInUser(): Promise<{ id: string; cookie: string }> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return { id: user.id, cookie: cookieHeader({ [AuthCookie.Session]: token }) };
}

async function join(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
): Promise<void> {
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId, role },
  });
}

function call(
  path: string,
  cookie: string,
  init: { method?: string; body?: unknown } = {},
): Promise<Response> {
  return fetch(`${auth.baseUrl}/workspaces/${ws}/projects${path}`, {
    method: init.method ?? 'GET',
    headers: { cookie, 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

function uniqueKey(): string {
  return `K${randomUUID()
    .replace(/[^0-9]/g, '')
    .slice(0, 6)}`;
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: 'Polaris 팀' },
  });
  const member = await signedInUser();
  await join(workspace.id, member.id, 'member');
  memberCookie = member.cookie;
  outsiderCookie = (await signedInUser()).cookie;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('프로젝트 만들기 (A05 · 명세 C-1)', () => {
  it('member가 만들면 기획 문서 다섯 개가 PRD부터 순서대로 생긴다 (AC-PE-01)', async () => {
    const key = uniqueKey();
    const created = await call('', memberCookie, {
      method: 'POST',
      body: { name: 'Polaris Atlas', key },
    });
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({
      key,
      name: 'Polaris Atlas',
      agentDirectEdit: false,
    });

    const docs = await call(`/${key}/planning-documents`, memberCookie);
    const body = (await docs.json()) as { items: { kind: string }[] };
    expect(body.items.map((item) => item.kind)).toEqual([
      'prd',
      'ia',
      'policy',
      'flow',
      'screens',
    ]);
  });

  it('같은 팀에서 키가 겹치면 409 project.key_taken', async () => {
    const key = uniqueKey();
    await call('', memberCookie, {
      method: 'POST',
      body: { name: '첫 번째', key },
    });
    const again = await call('', memberCookie, {
      method: 'POST',
      body: { name: '두 번째', key },
    });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: 'project.key_taken' });
  });

  it('키 형식이 틀리면 400', async () => {
    const response = await call('', memberCookie, {
      method: 'POST',
      body: { name: '소문자', key: 'atlas' },
    });
    expect(response.status).toBe(400);
  });
});

describe('권한', () => {
  it('로그인하지 않으면 401', async () => {
    const response = await call('', '');
    expect(response.status).toBe(401);
  });

  it('팀 구성원이 아니면 목록 · 만들기 · 설정 모두 팀이 없는 것처럼 404', async () => {
    const key = uniqueKey();
    await call('', memberCookie, {
      method: 'POST',
      body: { name: '팀 프로젝트', key },
    });
    const responses = await Promise.all([
      call('', outsiderCookie),
      call('', outsiderCookie, {
        method: 'POST',
        body: { name: '침입', key: uniqueKey() },
      }),
      call(`/${key}`, outsiderCookie, {
        method: 'PATCH',
        body: { name: '바꿈' },
      }),
      call(`/${key}`, outsiderCookie, { method: 'DELETE' }),
    ]);
    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({
        code: 'request.not_found',
      });
    }
  });

  it('없는 팀은 404', async () => {
    const response = await fetch(
      `${auth.baseUrl}/workspaces/no-such-team/projects`,
      { headers: { cookie: memberCookie } },
    );
    expect(response.status).toBe(404);
  });
});

describe('프로젝트 설정 일반 (F08)', () => {
  it('이름 · 에이전트 직접 수정 허용을 바꾼다', async () => {
    const key = uniqueKey();
    await call('', memberCookie, {
      method: 'POST',
      body: { name: '옛 이름', key },
    });
    const renamed = await call(`/${key}`, memberCookie, {
      method: 'PATCH',
      body: { name: '새 이름' },
    });
    expect(await renamed.json()).toMatchObject({
      name: '새 이름',
      agentDirectEdit: false,
    });
    const toggled = await call(`/${key}`, memberCookie, {
      method: 'PATCH',
      body: { agentDirectEdit: true },
    });
    expect(await toggled.json()).toMatchObject({
      name: '새 이름',
      agentDirectEdit: true,
    });
  });

  it('삭제는 소프트 삭제: 목록에서 빠지고 같은 키를 다시 쓸 수 있다 (E-4)', async () => {
    const key = uniqueKey();
    await call('', memberCookie, {
      method: 'POST',
      body: { name: '지울 것', key },
    });
    const removed = await call(`/${key}`, memberCookie, { method: 'DELETE' });
    expect(removed.status).toBe(204);

    const list = (await (await call('', memberCookie)).json()) as {
      items: { key: string }[];
    };
    expect(list.items.map((item) => item.key)).not.toContain(key);
    expect((await call(`/${key}`, memberCookie)).status).toBe(404);

    const row = await testDb.prisma.project.findFirst({ where: { key } });
    expect(row?.deletedAt).not.toBeNull();

    const reused = await call('', memberCookie, {
      method: 'POST',
      body: { name: '다시', key },
    });
    expect(reused.status).toBe(201);
  });
});

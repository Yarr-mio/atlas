import { ErrorCode, WORKSPACE_SLUG_MAX } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  addMember,
  type SignedInUser,
  signedInUser,
} from './support/signed-in-user.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const WS = 'slug-team';
const OTHER_WS = 'other-team';
const PROJECT_KEY = 'ATLAS';
const BAD_REQUEST = 400;
const NOT_FOUND = 404;

let testDb: TestDatabase;
let auth: AuthApp;
let member: SignedInUser;

function api(path: string, cookie: string) {
  return jsonRequest(`${auth.baseUrl}${path}`, cookie);
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  member = await signedInUser(testDb, auth);
  const workspace = await testDb.prisma.workspace.create({
    data: { slug: WS, name: '내 팀' },
  });
  await addMember(testDb, workspace.id, member.id);
  await testDb.prisma.project.create({
    data: { workspaceId: workspace.id, key: PROJECT_KEY, name: PROJECT_KEY },
  });
  await testDb.prisma.workspace.create({
    data: { slug: OTHER_WS, name: '남의 팀' },
  });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('팀 주소 파라미터 (리뷰 #17)', () => {
  const ROUTES = [
    '',
    '/members',
    '/invites',
    '/agent-guide',
    '/audit-logs',
    '/events',
    '/projects',
    `/projects/${PROJECT_KEY}`,
    `/projects/${PROJECT_KEY}/planning-documents`,
    `/projects/${PROJECT_KEY}/trash`,
    `/projects/${PROJECT_KEY}/assets/${randomUUID()}`,
  ];
  const INVALID_SLUGS = [
    'Bad_Slug',
    'a',
    'new',
    'x'.repeat(WORKSPACE_SLUG_MAX + 1),
  ];

  it('형식이 틀린 주소는 모든 라우트에서 400', async () => {
    for (const slug of INVALID_SLUGS) {
      for (const route of ROUTES) {
        const res = await api(`/workspaces/${slug}${route}`, member.cookie);
        expect({ route, slug, status: res.status }).toEqual({
          route,
          slug,
          status: BAD_REQUEST,
        });
        expect(((await res.json()) as { code?: string }).code).toBe(
          ErrorCode.RequestInvalid,
        );
      }
    }
  });

  it('형식은 맞는데 없거나 내 팀이 아니면 모든 라우트에서 404', async () => {
    for (const slug of ['no-such-team', OTHER_WS]) {
      for (const route of ROUTES) {
        const res = await api(`/workspaces/${slug}${route}`, member.cookie);
        expect({ route, slug, status: res.status }).toEqual({
          route,
          slug,
          status: NOT_FOUND,
        });
      }
    }
  });
});

import { randomUUID } from 'node:crypto';
import type * as Policy from '@polaris/policy';
import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { WorkspaceRole } from '@/infra/prisma/index.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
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
import { startTestStorage } from './support/test-storage.ts';

/** 지금은 모든 역할이 document.edit을 가져 차이가 없다. 읽기만 하는 역할이 생긴 경우를 member로 흉내 낸다 */
const READ_ONLY_ROLE = 'member';
const EDIT_ACTION: Policy.Action = 'document.edit';

vi.mock('@polaris/policy', async (importOriginal) => {
  const actual = await importOriginal<typeof Policy>();
  const can: typeof actual.can = (actor, action, resource) =>
    !(actor.role === READ_ONLY_ROLE && action === EDIT_ACTION) &&
    actual.can(actor, action, resource);
  return { ...actual, can };
});

const CONTAINER_TIMEOUT_MS = 180_000;
const PROJECT_KEY = 'ATLAS';
const PNG = 'image/png';
const IMAGE_BYTES = 2048;
const SHA256_HEX_LENGTH = 64;
const OK = 200;
const CREATED = 201;
const FORBIDDEN = 403;
const NOT_FOUND = 404;

let testDb: TestDatabase;
let auth: AuthApp;
let ws: string;
let assetId: string;
let editorCookie: string;
let readerCookie: string;

async function signedInMember(
  workspaceId: string,
  role: WorkspaceRole,
): Promise<string> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: role },
  });
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId: user.id, role },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return cookieHeader({ [AuthCookie.Session]: token });
}

function call(
  path: string,
  cookie: string,
  init: { method?: string; body?: unknown } = {},
): Promise<Response> {
  return fetch(
    `${auth.baseUrl}/workspaces/${ws}/projects/${PROJECT_KEY}/assets${path}`,
    {
      method: init.method ?? 'GET',
      headers: { cookie, 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    },
  );
}

const upload = (cookie: string) =>
  call('', cookie, {
    method: 'POST',
    body: {
      mime: PNG,
      size: IMAGE_BYTES,
      sha256: '0'.repeat(SHA256_HEX_LENGTH),
    },
  });

const complete = (cookie: string, id: string) =>
  call(`/${id}/complete`, cookie, { method: 'POST' });

async function expectForbidden(res: Response): Promise<void> {
  expect(res.status).toBe(FORBIDDEN);
  expect(await res.json()).toMatchObject({ code: ErrorCode.AuthForbidden });
}

beforeAll(async () => {
  const [database, storage] = await Promise.all([
    startTestDatabase(),
    startTestStorage(),
  ]);
  testDb = database;
  auth = await startAuthApp(testDb.databaseUrl, { storage });
  ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: '팀' },
  });
  const tenant = testDb.db.tenant(workspace.id);
  const project = await tenant.project.create({
    data: { workspaceId: workspace.id, key: PROJECT_KEY, name: 'Atlas' },
  });
  const asset = await tenant.asset.create({
    data: {
      workspaceId: workspace.id,
      projectId: project.id,
      mime: PNG,
      size: IMAGE_BYTES,
      sha256: '0'.repeat(SHA256_HEX_LENGTH),
      s3Key: `assets/${randomUUID()}`,
    },
  });
  assetId = asset.id;
  editorCookie = await signedInMember(workspace.id, 'admin');
  readerCookie = await signedInMember(workspace.id, READ_ONLY_ROLE);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('파일 권한 (리뷰 #14)', () => {
  it('업로드는 document.edit: 편집 못 하는 팀원은 403, 편집하는 팀원은 201', async () => {
    await expectForbidden(await upload(readerCookie));
    expect((await upload(editorCookie)).status).toBe(CREATED);
  });

  it('업로드 완료는 document.edit: 편집 못 하는 팀원은 파일을 찾기 전에 403', async () => {
    await expectForbidden(await complete(readerCookie, assetId));
    expect((await complete(editorCookie, randomUUID())).status).toBe(NOT_FOUND);
  });

  it('내려받기는 팀 멤버십만: 편집 못 하는 팀원도 받는다', async () => {
    expect((await call(`/${assetId}`, readerCookie)).status).toBe(OK);
  });

  it('복사는 그대로 document.edit', async () => {
    const res = await call('/copy', readerCookie, {
      method: 'POST',
      body: { sourceAssetIds: [assetId] },
    });
    await expectForbidden(res);
  });
});

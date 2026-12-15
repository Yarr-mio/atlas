import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  ASSET_COPY_MAX,
  type Asset,
  type AssetDownload,
  type AssetUpload,
  type CopiedAssets,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import {
  startTestStorage,
  type StorageSettings,
} from './support/test-storage.ts';
// 리뷰(2026-12-17): 쿠키 이름을 글자로 다시 두지 않고 AuthCookie를 쓴다(테스트 10곳 공통)
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';

const CONTAINER_TIMEOUT_MS = 180_000;
const PNG = 'image/png';
const IMAGE_BYTES = 2048;
/** 원본 프로젝트 · 같은 팀 다른 프로젝트 · 다른 팀 프로젝트 */
const SOURCE_KEY = 'ATLAS';
const TARGET_KEY = 'ORBIT';
const OTHER_TEAM_KEY = 'NOVA';
const DELETED_KEY = 'GONE';

let testDb: TestDatabase;
let storage: StorageSettings;
let auth: AuthApp;
let teamWs: string;
let otherWs: string;
let teamId: string;
let otherTeamId: string;
/** 두 팀 모두의 팀원 */
let bothCookie: string;
/** 다른 팀에만 있는 사람 */
let otherOnlyCookie: string;

interface Workspace {
  id: string;
  slug: string;
}

async function signedInUser(): Promise<{ id: string; cookie: string }> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return { id: user.id, cookie: cookieHeader({ [AuthCookie.Session]: token }) };
}

async function team(keys: readonly string[]): Promise<Workspace> {
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: `team-${randomUUID().slice(0, 8)}`, name: 'Polaris 팀' },
  });
  for (const key of keys) {
    await testDb.db.tenant(workspace.id).project.create({
      data: { workspaceId: workspace.id, key, name: key },
    });
  }
  return workspace;
}

async function join(workspaceId: string, userId: string): Promise<void> {
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId, role: 'member' },
  });
}

interface Call {
  cookie: string;
  method?: string;
  body?: unknown;
}

function assets(
  ws: string,
  key: string,
  path: string,
  { cookie, ...init }: Call,
): Promise<Response> {
  return fetch(
    `${auth.baseUrl}/workspaces/${ws}/projects/${key}/assets${path}`,
    {
      method: init.method ?? 'GET',
      headers: { cookie, 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    },
  );
}

function copy(
  ws: string,
  key: string,
  cookie: string,
  sourceAssetIds: readonly string[],
): Promise<Response> {
  return assets(ws, key, '/copy', {
    cookie,
    method: 'POST',
    body: { sourceAssetIds },
  });
}

/** 올리고 S3에 PUT. verify면 완료 확인까지 */
async function uploaded(
  ws: string,
  key: string,
  verify = true,
): Promise<{ id: string; bytes: Uint8Array }> {
  const bytes = new Uint8Array(randomBytes(IMAGE_BYTES));
  const created = await assets(ws, key, '', {
    cookie: bothCookie,
    method: 'POST',
    body: {
      mime: PNG,
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
  });
  const upload = (await created.json()) as AssetUpload;
  await fetch(upload.url, {
    method: upload.method,
    headers: upload.headers,
    body: bytes,
  });
  if (verify) {
    const complete = await assets(ws, key, `/${upload.asset.id}/complete`, {
      cookie: bothCookie,
      method: 'POST',
    });
    expect(((await complete.json()) as Asset).id).toBe(upload.asset.id);
  }
  return { id: upload.asset.id, bytes };
}

async function downloaded(
  ws: string,
  key: string,
  assetId: string,
): Promise<Uint8Array> {
  const response = await assets(ws, key, `/${assetId}`, {
    cookie: bothCookie,
  });
  expect(response.status).toBe(200);
  const { url } = (await response.json()) as AssetDownload;
  return new Uint8Array(await (await fetch(url)).arrayBuffer());
}

const assetCount = (workspaceId: string) =>
  testDb.db.tenant(workspaceId).asset.count();

beforeAll(async () => {
  [testDb, storage] = await Promise.all([
    startTestDatabase(),
    startTestStorage(),
  ]);
  auth = await startAuthApp(testDb.databaseUrl, { storage });
  const [first, second] = await Promise.all([
    team([SOURCE_KEY, TARGET_KEY, DELETED_KEY]),
    team([OTHER_TEAM_KEY]),
  ]);
  teamWs = first.slug;
  teamId = first.id;
  otherWs = second.slug;
  otherTeamId = second.id;
  const both = await signedInUser();
  await join(teamId, both.id);
  await join(otherTeamId, both.id);
  bothCookie = both.cookie;
  const otherOnly = await signedInUser();
  await join(otherTeamId, otherOnly.id);
  otherOnlyCookie = otherOnly.cookie;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('다른 프로젝트로 파일 복사 (W06 결정 9 · AC-PE-07)', () => {
  it('같은 팀 다른 프로젝트로 복사하면 대상 프로젝트의 확인된 새 파일이 생기고 같은 바이트를 받는다', async () => {
    const source = await uploaded(teamWs, SOURCE_KEY);

    const response = await copy(teamWs, TARGET_KEY, bothCookie, [source.id]);
    expect(response.status).toBe(200);
    const copied = (await response.json()) as CopiedAssets;
    const newId = copied[source.id];
    expect(newId).toBeDefined();
    expect(newId).not.toBe(source.id);

    const target = await testDb.db
      .tenant(teamId)
      .project.findFirstOrThrow({ where: { key: TARGET_KEY } });
    const row = await testDb.prisma.asset.findUniqueOrThrow({
      where: { id: newId! },
    });
    expect(row).toMatchObject({
      workspaceId: teamId,
      projectId: target.id,
      s3Key: `${teamId}/${target.id}/${newId}`,
      mime: PNG,
      size: IMAGE_BYTES,
    });
    expect(row.verifiedAt).not.toBeNull();
    expect(await downloaded(teamWs, TARGET_KEY, newId!)).toEqual(source.bytes);
    expect(await downloaded(teamWs, SOURCE_KEY, source.id)).toEqual(
      source.bytes,
    );
    expect(
      (await assets(teamWs, SOURCE_KEY, `/${newId}`, { cookie: bothCookie }))
        .status,
    ).toBe(404);
  });

  it('같은 프로젝트 파일은 복사하지 않고 그대로 돌려준다', async () => {
    const source = await uploaded(teamWs, SOURCE_KEY);
    const before = await assetCount(teamId);

    const response = await copy(teamWs, SOURCE_KEY, bothCookie, [source.id]);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ [source.id]: source.id });
    expect(await assetCount(teamId)).toBe(before);
  });

  it('원본 프로젝트에 권한이 없으면(그 팀의 팀원이 아니면) 404, 아무것도 만들지 않는다', async () => {
    const source = await uploaded(teamWs, SOURCE_KEY);
    const before = await assetCount(otherTeamId);

    const response = await copy(otherWs, OTHER_TEAM_KEY, otherOnlyCookie, [
      source.id,
    ]);
    expect(response.status).toBe(404);
    expect(await assetCount(otherTeamId)).toBe(before);
  });

  it('대상 프로젝트에 권한이 없으면(그 팀의 팀원이 아니면) 404', async () => {
    const source = await uploaded(teamWs, SOURCE_KEY);

    const response = await copy(teamWs, TARGET_KEY, otherOnlyCookie, [
      source.id,
    ]);
    expect(response.status).toBe(404);
  });

  it('두 팀 모두의 팀원이어도 다른 팀 파일은 404, 아무것도 만들지 않는다', async () => {
    const source = await uploaded(teamWs, SOURCE_KEY);
    const before = await assetCount(otherTeamId);

    const response = await copy(otherWs, OTHER_TEAM_KEY, bothCookie, [
      source.id,
    ]);
    expect(response.status).toBe(404);
    expect(await assetCount(otherTeamId)).toBe(before);
  });

  it('없는 파일이 하나라도 있으면 404, 나머지도 복사하지 않는다', async () => {
    const source = await uploaded(teamWs, SOURCE_KEY);
    const before = await assetCount(teamId);

    expect(
      (await copy(teamWs, TARGET_KEY, bothCookie, [randomUUID()])).status,
    ).toBe(404);
    expect(
      (await copy(teamWs, TARGET_KEY, bothCookie, [source.id, randomUUID()]))
        .status,
    ).toBe(404);
    expect(await assetCount(teamId)).toBe(before);
  });

  it('완료 확인 전 파일 · 지운 프로젝트의 파일은 404', async () => {
    const unverified = await uploaded(teamWs, SOURCE_KEY, false);
    expect(
      (await copy(teamWs, TARGET_KEY, bothCookie, [unverified.id])).status,
    ).toBe(404);

    const inDeleted = await uploaded(teamWs, DELETED_KEY);
    await testDb.db.tenant(teamId).project.updateMany({
      where: { key: DELETED_KEY },
      data: { deletedAt: new Date() },
    });
    expect(
      (await copy(teamWs, TARGET_KEY, bothCookie, [inDeleted.id])).status,
    ).toBe(404);
  });

  it(`한 번에 ${ASSET_COPY_MAX}개를 넘으면 400`, async () => {
    const ids = Array.from({ length: ASSET_COPY_MAX + 1 }, () => randomUUID());
    expect((await copy(teamWs, TARGET_KEY, bothCookie, ids)).status).toBe(400);
  });
});

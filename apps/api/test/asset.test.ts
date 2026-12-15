import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  ASSET_IMAGE_MAX_BYTES,
  ASSET_TOO_LARGE_MESSAGE,
  type AssetDownload,
  type AssetUpload,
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
const PROJECT_KEY = 'ATLAS';
const PNG = 'image/png';
const IMAGE_BYTES = 2048;

let testDb: TestDatabase;
let storage: StorageSettings;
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

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function requestUpload(
  cookie: string,
  file: { mime: string; size: number; sha256?: string },
): Promise<Response> {
  return call('', cookie, {
    method: 'POST',
    body: { sha256: sha256(new Uint8Array()), ...file },
  });
}

function putObject(upload: AssetUpload, body: Uint8Array): Promise<Response> {
  return fetch(upload.url, {
    method: upload.method,
    headers: upload.headers,
    body,
  });
}

beforeAll(async () => {
  [testDb, storage] = await Promise.all([
    startTestDatabase(),
    startTestStorage(),
  ]);
  auth = await startAuthApp(testDb.databaseUrl, {
    storage,
  });
  ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: 'Polaris 팀' },
  });
  await testDb.db.tenant(workspace.id).project.create({
    data: { workspaceId: workspace.id, key: PROJECT_KEY, name: 'Atlas' },
  });
  const member = await signedInUser();
  await testDb.db.tenant(workspace.id).workspaceMember.create({
    data: { workspaceId: workspace.id, userId: member.id, role: 'member' },
  });
  memberCookie = member.cookie;
  outsiderCookie = (await signedInUser()).cookie;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('파일 업로드 (S-10 · DEC-14)', () => {
  it('팀원은 presigned PUT으로 올리고 presigned GET으로 같은 바이트를 받는다', async () => {
    const bytes = new Uint8Array(randomBytes(IMAGE_BYTES));
    const created = await requestUpload(memberCookie, {
      mime: PNG,
      size: bytes.length,
      sha256: sha256(bytes),
    });
    expect(created.status).toBe(201);
    const upload = (await created.json()) as AssetUpload;
    expect(upload.asset).toMatchObject({ mime: PNG, size: bytes.length });

    const row = await testDb.prisma.asset.findUniqueOrThrow({
      where: { id: upload.asset.id },
    });
    expect(row.s3Key).toBe(`${row.workspaceId}/${row.projectId}/${row.id}`);
    expect(row.sha256).toBe(sha256(bytes));

    expect((await putObject(upload, bytes)).status).toBe(200);

    const download = await call(`/${upload.asset.id}`, memberCookie);
    expect(download.status).toBe(200);
    const { url } = (await download.json()) as AssetDownload;
    const object = await fetch(url);
    expect(object.status).toBe(200);
    expect(object.headers.get('content-type')).toBe(PNG);
    expect(new Uint8Array(await object.arrayBuffer())).toEqual(bytes);
  });

  it('서명한 크기와 다른 바이트를 올리면 저장소가 거절한다', async () => {
    const created = await requestUpload(memberCookie, {
      mime: PNG,
      size: IMAGE_BYTES,
    });
    const upload = (await created.json()) as AssetUpload;
    const response = await putObject(
      upload,
      new Uint8Array(randomBytes(IMAGE_BYTES + 1)),
    );
    expect(response.ok).toBe(false);
  });

  it('다른 팀 사용자는 PUT · GET 주소를 받지 못한다', async () => {
    const created = await requestUpload(memberCookie, {
      mime: PNG,
      size: IMAGE_BYTES,
    });
    const { asset } = (await created.json()) as AssetUpload;

    const upload = await requestUpload(outsiderCookie, {
      mime: PNG,
      size: IMAGE_BYTES,
    });
    expect(upload.status).toBe(404);
    expect((await call(`/${asset.id}`, outsiderCookie)).status).toBe(404);
  });

  it('10MB를 넘으면 413 asset.too_large "사진 크기를 줄여 주세요"', async () => {
    const response = await requestUpload(memberCookie, {
      mime: PNG,
      size: ASSET_IMAGE_MAX_BYTES + 1,
    });
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({
      code: 'asset.too_large',
      detail: ASSET_TOO_LARGE_MESSAGE,
    });
  });

  it('PNG · JPG · WebP가 아니면 415 asset.type_unsupported', async () => {
    const response = await requestUpload(memberCookie, {
      mime: 'image/gif',
      size: IMAGE_BYTES,
    });
    expect(response.status).toBe(415);
    expect(await response.json()).toMatchObject({
      code: 'asset.type_unsupported',
    });
  });

  it('없는 파일은 404', async () => {
    expect((await call(`/${randomUUID()}`, memberCookie)).status).toBe(404);
  });
});

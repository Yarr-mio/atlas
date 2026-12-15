import {
  ensureSchemaVersion,
  prdBodyJson,
  prdSectionBody,
  selectPrdInfo,
  selectPrdSections,
} from '@polaris/doc-model';
import {
  type AssetUpload,
  PRD_SCOPE_SUBHEADINGS,
  PRD_SECTION_KEYS,
  PrdNodeType,
  PrdSectionKey,
} from '@polaris/schema';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import {
  DocumentSeedService,
  writtenOn,
} from '@/modules/document/document-seed.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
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
const PROJECT_NAME = '알림톡';
const MEMBER_NAME = '민석';
const PNG = 'image/png';
const IMAGE_BYTES = 2048;
const SERVER = 'server';

let testDb: TestDatabase;
let storage: StorageSettings;
let auth: AuthApp;
let ws: string;
let workspaceId: string;
let projectId: string;
let memberId: string;
let memberCookie: string;

function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function assetsCall(path: string, init: { method?: string; body?: unknown }) {
  return fetch(
    `${auth.baseUrl}/workspaces/${ws}/projects/${PROJECT_KEY}/assets${path}`,
    {
      method: init.method ?? 'GET',
      headers: { cookie: memberCookie, 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    },
  );
}

/** 업로드 주소를 받는다. claimed는 요청에 적는 바이트(해시 · 크기), sent는 실제로 올리는 바이트 */
async function upload(
  claimed: Uint8Array,
  sent: Uint8Array | null = claimed,
): Promise<string> {
  const created = await assetsCall('', {
    method: 'POST',
    body: { mime: PNG, size: claimed.length, sha256: sha256(claimed) },
  });
  const target = (await created.json()) as AssetUpload;
  if (sent) {
    const put = await fetch(target.url, {
      method: target.method,
      headers: target.headers,
      body: sent,
    });
    expect(put.ok).toBe(true);
  }
  return target.asset.id;
}

function complete(assetId: string): Promise<Response> {
  return assetsCall(`/${assetId}/complete`, { method: 'POST' });
}

function verifiedAt(assetId: string) {
  return testDb.prisma.asset
    .findUniqueOrThrow({ where: { id: assetId } })
    .then((row) => row.verifiedAt);
}

/** 프로젝트를 만든 사람이 만든 PRD와 서버가 처음 불러올 때 채운 Y.Doc */
async function seededPrd(): Promise<{ target: StoreTarget; doc: Y.Doc }> {
  const document = await testDb.db.tenant(workspaceId).document.create({
    data: { workspaceId, projectId, type: 'prd', createdBy: memberId },
  });
  const target: StoreTarget = {
    workspaceId,
    projectId,
    documentId: document.id,
    documentType: 'prd',
  };
  const doc = new Y.Doc();
  ensureSchemaVersion(doc, SERVER);
  await auth.app.get(DocumentSeedService).seed(target, doc, SERVER);
  return { target, doc };
}

function putImage(doc: Y.Doc, assetIds: readonly string[]): void {
  const [first] = selectPrdSections(doc);
  const body = first && prdSectionBody(doc, first.id);
  if (!body) {
    throw new Error('절이 없다');
  }
  body.delete(0, body.length);
  body.insert(
    0,
    assetIds.map((assetId) => {
      const image = new Y.XmlElement('image');
      image.setAttribute('assetId', assetId);
      return image;
    }),
  );
}

async function store(target: StoreTarget, doc: Y.Doc): Promise<void> {
  await expect(
    auth.app.get(DocumentStoreService).store(target, doc),
  ).resolves.toEqual({ ok: true });
}

function documentAssets(documentId: string) {
  return testDb.db
    .tenant(workspaceId)
    .documentAsset.findMany({ where: { documentId } })
    .then((rows) => rows.map((row) => row.assetId));
}

beforeAll(async () => {
  [testDb, storage] = await Promise.all([
    startTestDatabase(),
    startTestStorage(),
  ]);
  auth = await startAuthApp(testDb.databaseUrl, { storage });
  ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: 'Polaris 팀' },
  });
  workspaceId = workspace.id;
  const project = await testDb.db.tenant(workspaceId).project.create({
    data: { workspaceId, key: PROJECT_KEY, name: PROJECT_NAME },
  });
  projectId = project.id;
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: MEMBER_NAME },
  });
  memberId = user.id;
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId: user.id, role: 'member' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  memberCookie = cookieHeader({ [AuthCookie.Session]: token });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('업로드 완료 확인 (W03 브리핑 결정 8)', () => {
  it('올린 객체의 크기 · 해시가 요청과 같으면 확인 표시를 남긴다', async () => {
    const assetId = await upload(new Uint8Array(randomBytes(IMAGE_BYTES)));
    const response = await complete(assetId);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: assetId, mime: PNG });
    expect(await verifiedAt(assetId)).toBeInstanceOf(Date);
    expect((await complete(assetId)).status).toBe(200);
  });

  it('해시가 다르거나 객체가 없으면 422 asset.unverified, 확인 표시가 없다', async () => {
    const claimed = new Uint8Array(randomBytes(IMAGE_BYTES));
    const other = new Uint8Array(randomBytes(IMAGE_BYTES));
    const mismatched = await upload(claimed, other);
    const response = await complete(mismatched);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: 'asset.unverified' });
    expect(await verifiedAt(mismatched)).toBeNull();

    const missing = await upload(claimed, null);
    expect((await complete(missing)).status).toBe(422);
    expect(await verifiedAt(missing)).toBeNull();
  });
});

describe('PRD 처음 불러오기 · 투영 (C21 · PRD-2 · S-3 · E-9)', () => {
  it('문서 정보 처음 값과 14개 절을 채우고, 절은 section anchor가 된다', async () => {
    const { target, doc } = await seededPrd();
    const project = await testDb.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
    });
    expect(selectPrdInfo(doc)).toMatchObject({
      product: PROJECT_NAME,
      author: MEMBER_NAME,
      writtenOn: writtenOn(project.createdAt),
      docName: '',
    });
    await store(target, doc);
    const anchors = await testDb.db.tenant(workspaceId).anchor.findMany({
      where: { documentId: target.documentId, kind: 'section' },
    });
    expect(anchors).toHaveLength(PRD_SECTION_KEYS.length);
    expect(anchors.map((anchor) => anchor.itemKey).sort()).toEqual(
      selectPrdSections(doc)
        .map((section) => section.id)
        .sort(),
    );
  });

  it('새 PRD 5절 범위는 `포함 범위` · `제외 범위` 소제목으로 시작하고 저장 검증을 통과한다 (W4-D8)', async () => {
    const { target, doc } = await seededPrd();
    const scope = selectPrdSections(doc).find(
      (section) => section.key === PrdSectionKey.enum.scope,
    );
    const body = scope && prdSectionBody(doc, scope.id);
    const headings = (body ? prdBodyJson(body) : [])
      .filter((node) => node.type === PrdNodeType.enum.heading)
      .map((node) =>
        'content' in node
          ? node.content.map((child) => ('text' in child ? child.text : ''))
          : [],
      )
      .map((texts) => texts.join(''));
    expect(headings).toEqual([...PRD_SCOPE_SUBHEADINGS]);
    await store(target, doc);
  });

  it('확인된 자산만 document_asset으로 잇고, 본문에서 빼면 행을 지운다', async () => {
    const verified = await upload(new Uint8Array(randomBytes(IMAGE_BYTES)));
    expect((await complete(verified)).status).toBe(200);
    const unverified = await upload(new Uint8Array(randomBytes(IMAGE_BYTES)));
    const { target, doc } = await seededPrd();

    putImage(doc, [verified, unverified]);
    await store(target, doc);
    expect(await documentAssets(target.documentId)).toEqual([verified]);

    putImage(doc, []);
    await store(target, doc);
    expect(await documentAssets(target.documentId)).toEqual([]);
  });
});

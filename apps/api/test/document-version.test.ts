import { addPrdRow, ensureSchemaVersion } from '@polaris/doc-model';
import { ErrorCode, type VersionStatus } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import {
  VERSION_JUDGE,
  type VersionJudge,
} from '@/modules/version/version-judge.ts';
import {
  type AuthApp,
  cookieHeader,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const KEY = 'VER';
const SERVER = 'server';
const SUMMARY = 'FR-02 추가';
const REASON = '가입 흐름 보완';

/** 개발 문서 종류가 아직 없어(W11) 이 테스트가 개발 문서로 정한 문서 */
const developmentDocs = new Set<string>();
const judgeForTest: VersionJudge = ({ id }) => !developmentDocs.has(id);

let testDb: TestDatabase;
let auth: AuthApp;
let store: DocumentStoreService;

interface Team {
  ws: string;
  cookie: string;
  target: StoreTarget;
  doc: Y.Doc;
}

interface Problem {
  code: string;
  detail: string;
}

async function team(): Promise<Team> {
  const ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: '팀' },
  });
  const workspaceId = workspace.id;
  const tenant = testDb.db.tenant(workspaceId);
  const { id: projectId } = await tenant.project.create({
    data: { workspaceId, key: KEY, name: '버전' },
  });
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  await tenant.workspaceMember.create({
    data: { workspaceId, userId: user.id, role: 'member' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  const document = await tenant.document.create({
    data: { workspaceId, projectId, type: 'prd' },
  });
  const target: StoreTarget = {
    workspaceId,
    projectId,
    documentId: document.id,
    documentType: 'prd',
  };
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  await auth.app.get(DocumentSeedService).seed(target, doc, SERVER);
  return {
    ws,
    cookie: cookieHeader({ [AuthCookie.Session]: token }),
    target,
    doc,
  };
}

async function save(owner: Team): Promise<void> {
  await expect(store.store(owner.target, owner.doc)).resolves.toEqual({
    ok: true,
  });
}

/** 문서 내용을 바꿔 저장한다 */
async function edit(owner: Team): Promise<void> {
  addPrdRow(owner.doc, 'functional', SERVER);
  await save(owner);
}

function call(
  caller: Team,
  path: string,
  body?: unknown,
  documentOf: Team = caller,
) {
  return fetch(
    `${auth.baseUrl}/workspaces/${caller.ws}/projects/${KEY}/documents/${documentOf.target.documentId}/${path}`,
    {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie: caller.cookie, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
}

async function status(owner: Team): Promise<VersionStatus> {
  const res = await call(owner, 'version-status');
  expect(res.status).toBe(200);
  return (await res.json()) as VersionStatus;
}

async function tag(owner: Team, body: unknown): Promise<VersionStatus> {
  const res = await call(owner, 'versions', body);
  expect(res.status).toBe(201);
  return (await res.json()) as VersionStatus;
}

async function rejected(res: Response, status: number): Promise<Problem> {
  expect(res.status).toBe(status);
  return (await res.json()) as Problem;
}

const NOTES = { changeSummary: SUMMARY, changeReason: REASON };

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl, {
    overrides: [{ provide: VERSION_JUDGE, useValue: judgeForTest }],
  });
  store = auth.app.get(DocumentStoreService);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('버전 태그 (W09-01 · CD-11 ~ CD-15)', () => {
  it('태그가 없으면 표시할 버전이 없고, 첫 태그는 변경 노트 없이 달린다(AC-CD-07)', async () => {
    const owner = await team();
    await save(owner);
    expect(await status(owner)).toEqual({
      currentLabel: null,
      changing: false,
      tagged: false,
      maxLabel: null,
    });

    const tagged = await tag(owner, { label: '1.0.0' });
    const expected = {
      currentLabel: '1.0.0',
      changing: false,
      tagged: true,
      maxLabel: '1.0.0',
    };
    expect(tagged).toEqual(expected);
    expect(await status(owner)).toEqual(expected);

    const [version] = await testDb.db
      .tenant(owner.target.workspaceId)
      .documentVersion.findMany({
        where: { documentId: owner.target.documentId },
      });
    expect(version).toMatchObject({
      label: '1.0.0',
      changeSummary: null,
      changeReason: null,
    });
  });

  it('태그 뒤에는 변경 중이 아니고, 내용을 바꿔 저장하면 변경 중이다. 같은 내용으로 다시 저장해도 그대로다', async () => {
    const owner = await team();
    await save(owner);
    await tag(owner, { label: '1.0.0' });
    await save(owner);
    expect((await status(owner)).changing).toBe(false);

    await edit(owner);
    expect(await status(owner)).toMatchObject({
      currentLabel: '1.0.0',
      changing: true,
    });

    expect(await tag(owner, { label: '1.1.0', ...NOTES })).toMatchObject({
      currentLabel: '1.1.0',
      changing: false,
      maxLabel: '1.1.0',
    });
  });

  it('두 번째 태그부터 변경 노트 두 칸이 모두 있어야 한다(CD-14)', async () => {
    const owner = await team();
    await save(owner);
    await tag(owner, { label: '1.0.0' });
    await edit(owner);

    const empty = await rejected(
      await call(owner, 'versions', { label: '1.1.0' }),
      400,
    );
    expect(empty.code).toBe(ErrorCode.VersionNoteRequired);
    const blank = await rejected(
      await call(owner, 'versions', {
        label: '1.1.0',
        changeSummary: SUMMARY,
        changeReason: '   ',
      }),
      400,
    );
    expect(blank.code).toBe(ErrorCode.VersionNoteRequired);
    expect((await status(owner)).currentLabel).toBe('1.0.0');
  });

  it('가장 큰 태그보다 작거나 같은 번호는 거부한다(AC-CD-09)', async () => {
    const owner = await team();
    await save(owner);
    await tag(owner, { label: '1.0.0' });
    await edit(owner);
    await tag(owner, { label: '1.1.0', ...NOTES });
    await edit(owner);

    for (const label of ['1.0.5', '1.1.0', '1.1.0-beta.1']) {
      const problem = await rejected(
        await call(owner, 'versions', { label, ...NOTES }),
        409,
      );
      expect(problem).toMatchObject({
        code: ErrorCode.VersionLabelNotGreater,
        detail: 'v1.1.0보다 커야 합니다',
      });
    }
    const malformed = await call(owner, 'versions', {
      label: 'v1.2.0',
      ...NOTES,
    });
    expect(malformed.status).toBe(400);
    expect(await status(owner)).toMatchObject({
      currentLabel: '1.1.0',
      maxLabel: '1.1.0',
      changing: true,
    });
  });

  it('개발 문서에는 태그를 달 수 없다', async () => {
    const owner = await team();
    await save(owner);
    developmentDocs.add(owner.target.documentId);
    const problem = await rejected(
      await call(owner, 'versions', { label: '1.0.0' }),
      400,
    );
    expect(problem.code).toBe(ErrorCode.VersionDocumentUnsupported);
  });

  it('다른 팀 문서는 상태도 태그도 없는 문서와 같은 404다', async () => {
    const owner = await team();
    const stranger = await team();
    await save(owner);

    const viaOwnTeam = await call(stranger, 'version-status', undefined, owner);
    expect(viaOwnTeam.status).toBe(404);
    const tagged = await call(stranger, 'versions', { label: '1.0.0' }, owner);
    expect(tagged.status).toBe(404);

    const viaOtherTeam = await fetch(
      `${auth.baseUrl}/workspaces/${owner.ws}/projects/${KEY}/documents/${owner.target.documentId}/versions`,
      {
        method: 'POST',
        headers: {
          cookie: stranger.cookie,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ label: '1.0.0' }),
      },
    );
    expect(viaOtherTeam.status).toBe(404);
    expect((await status(owner)).tagged).toBe(false);
  });
});

import {
  addApiEndpoint,
  addApiSchema,
  addEnvironment,
  addEnvVar,
  addErdColumn,
  addErdTable,
  deleteFixedItem,
  type FixedDocEdit,
  markdownTextOf,
  setApiEndpointTag,
  setCanvasRect,
  updateApiEndpoint,
} from '@polaris/doc-model';
import {
  type DevDocHead,
  type DevDocHistory,
  DocumentVariant,
  FIXED_DEV_DOC_NAME,
  type FixedDevDocKind,
  type WikilinkNames,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FixedDocReadService } from '@/modules/dev-doc/fixed-doc-read.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  type CollabClient,
  connect,
  waitFor,
} from './support/collab-client.ts';
import { appendBody, bodyBecomes, newDoc } from './support/dev-doc-body.ts';
import {
  callProject,
  freshProject,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  NOT_FOUND,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const STORE_TIMEOUT_MS = 20_000;
const TEST_TIMEOUT_MS = 60_000;

let testDb: TestDatabase;
let auth: AuthApp;
let f: QaCaseFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  f = await startQaCaseFixture(testDb, auth);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

const tenant = () => testDb.db.tenant(f.workspaceId);

function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}

interface OpenDoc {
  key: string;
  devDocId: string;
  documentId: string;
  client: CollabClient;
}

async function read<T>(path: string): Promise<T> {
  const response = await callProject(f, path, f.member.cookie);
  expect(response.status).toBe(OK);
  return (await response.json()) as T;
}

/** 프로젝트를 만들 때 생긴 빈 고정 문서의 구조화 본문을 연다 */
async function openFixed(key: string, kind: FixedDevDocKind): Promise<OpenDoc> {
  const { common } = await readTree(f, key);
  const devDocId = common.find((doc) => doc.kind === kind)!.id;
  const head = await read<DevDocHead>(`${key}/dev-docs/${devDocId}`);
  const documentId = head.documents.structured!;
  const client = await connect(auth.baseUrl, documentId, f.member.cookie);
  return { key, devDocId, documentId, client };
}

const anchorsOf = (documentId: string) =>
  tenant().anchor.findMany({ where: { documentId } });

const anchorOf = (documentId: string, itemKey: string) =>
  tenant().anchor.findFirst({ where: { documentId, itemKey } });

/** 저장이 끝나 anchor 이름이 그렇게 될 때까지 */
const labelBecomes = (documentId: string, itemKey: string, label: string) =>
  waitFor(
    async () => (await anchorOf(documentId, itemKey))?.label === label,
    STORE_TIMEOUT_MS,
  );

const renderOf = (documentId: string) =>
  tenant().documentRender.findUnique({ where: { documentId } });

describe('공통 고정 문서 저장(W11-2-01)', () => {
  it(
    'API 명세를 저장하면 anchor · AI용 Markdown · 이력이 함께 쓰이고, 이름이 바뀌어도 id가 그대로다',
    async () => {
      const key = await freshProject(f, 'A');
      const doc = await openFixed(key, 'api_spec');
      const { client, documentId } = doc;
      const save = idOf(
        addApiEndpoint(client.doc, { method: 'post', path: '/saves' }),
      );
      const schema = idOf(addApiSchema(client.doc, { name: 'SavedPosting' }));
      await labelBecomes(documentId, schema, 'SavedPosting');

      const before = await anchorOf(documentId, save);
      expect(before).toMatchObject({
        kind: 'endpoint',
        label: 'POST /saves',
        deleted: false,
      });
      expect((await renderOf(documentId))?.content).toContain(
        `## POST /saves   <!-- anchor: ${save} -->`,
      );

      updateApiEndpoint(client.doc, save, { path: '/saved-postings' });
      deleteFixedItem(client.doc, schema);
      await labelBecomes(documentId, save, 'POST /saved-postings');
      const after = await anchorOf(documentId, save);
      expect(after?.id).toBe(before?.id);
      expect(after?.contentHash).not.toBe(before?.contentHash);
      expect(await anchorOf(documentId, schema)).toMatchObject({
        label: 'SavedPosting',
        deleted: true,
      });
      expect((await renderOf(documentId))?.content).not.toContain(
        'SavedPosting',
      );

      const { items } = await read<DevDocHistory>(
        `${key}/dev-docs/${doc.devDocId}/history`,
      );
      expect(items[0]?.variant).toBe(DocumentVariant.enum.structured);
      expect(items[0]?.actors.map(({ userId }) => userId)).toEqual([
        f.member.id,
      ]);
      const changes = items.flatMap((entry) => entry.items);
      expect(changes.map((change) => change.itemKey)).toContain(save);
      client.close();
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'ERD: 카드를 옮긴 저장은 content_hash와 이력을 바꾸지 않는다',
    async () => {
      const key = await freshProject(f, 'E');
      const { client, documentId, devDocId } = await openFixed(key, 'erd');
      const table = idOf(
        addErdTable(client.doc, { name: 'saved_posting' }, { x: 0, y: 0 }),
      );
      const column = idOf(
        addErdColumn(client.doc, { parent: table, name: 'id' }),
      );
      await labelBecomes(documentId, column, 'saved_posting.id');
      const hash = (await anchorOf(documentId, table))?.contentHash;
      const history = () =>
        read<DevDocHistory>(`${key}/dev-docs/${devDocId}/history`);
      const entries = (await history()).items;
      const storedAt = (await renderOf(documentId))?.sourceUpdatedAt.getTime();

      setCanvasRect(client.doc, table, { x: 640 });
      await waitFor(
        async () =>
          (await renderOf(documentId))?.sourceUpdatedAt.getTime() !== storedAt,
        STORE_TIMEOUT_MS,
      );
      expect((await anchorOf(documentId, table))?.contentHash).toBe(hash);
      expect((await history()).items).toEqual(entries);
      client.close();
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '환경 · 배포: 항목과 설명 글이 한 문서에 저장되고, 비밀 변수의 값은 어디에도 없다',
    async () => {
      const key = await freshProject(f, 'V');
      const { client, documentId } = await openFixed(key, 'environment');
      addEnvironment(client.doc, { name: 'staging' });
      const secret = idOf(
        addEnvVar(client.doc, { name: 'DATABASE_URL', secret: true }),
      );
      markdownTextOf(client.doc).insert(0, '## 배포 절차\n금요일에 배포한다.');
      await waitFor(
        async () => (await renderOf(documentId))?.content.includes('금요일'),
        STORE_TIMEOUT_MS,
      );
      expect((await anchorsOf(documentId)).map(({ kind }) => kind)).toEqual(
        expect.arrayContaining(['environment', 'env_var']),
      );
      expect((await anchorOf(documentId, secret))?.label).toBe('DATABASE_URL');
      expect((await renderOf(documentId))?.content).toContain(
        '비밀(값은 저장하지 않음)',
      );
      client.close();
    },
    TEST_TIMEOUT_MS,
  );
});

describe('고정 문서 항목 위키링크(AC-CM-04)', () => {
  it(
    '엔드포인트 이름을 바꾸면 다른 문서의 링크 본문도 바뀌고, 지우면 대상 이름에서 빠진다',
    async () => {
      const key = await freshProject(f, 'L');
      const { client, documentId } = await openFixed(key, 'api_spec');
      const save = idOf(
        addApiEndpoint(client.doc, { method: 'post', path: '/saves' }),
      );
      await labelBecomes(documentId, save, 'POST /saves');
      const plan = await newDoc(f, key, '저장 계획');
      const body = plan.documents.human!;
      await appendBody(f, body, '\n[[API 명세#POST /saves|저장]]\n');

      updateApiEndpoint(client.doc, save, { path: '/saved-postings' });
      await bodyBecomes(f, body, '[[API 명세#POST /saved-postings|저장]]');
      await waitFor(
        async () =>
          (await anchorOf(documentId, save))?.pendingNames.length === 0,
        STORE_TIMEOUT_MS,
      );

      const names = async () =>
        (await read<WikilinkNames>(`${key}/wikilink-names`)).docs.find(
          ({ fileName }) => fileName === FIXED_DEV_DOC_NAME.api_spec,
        )?.names;
      expect(await names()).toEqual(['POST /saved-postings']);
      deleteFixedItem(client.doc, save);
      await waitFor(
        async () => (await anchorOf(documentId, save))?.deleted,
        STORE_TIMEOUT_MS,
      );
      expect(await names()).toEqual([]);
      client.close();
    },
    TEST_TIMEOUT_MS,
  );
});

describe('AI용 Markdown 읽기(CM-3)', () => {
  it(
    '필터에 맞는 절만 읽고, 저장 전이면 비었다고 하고, 다른 팀 사람은 404다',
    async () => {
      const key = await freshProject(f, 'R');
      const service = auth.app.get(FixedDocReadService, { strict: false });
      const params = { ws: f.ws, projectKey: key };
      expect(
        (await service.read(f.member.id, params, 'erd')).markdown,
      ).toContain('아직 내용이 없습니다');

      const { client, documentId } = await openFixed(key, 'api_spec');
      const save = idOf(
        addApiEndpoint(client.doc, { method: 'post', path: '/saves' }),
      );
      setApiEndpointTag(client.doc, save, { tag: 'saves', on: true });
      const me = idOf(
        addApiEndpoint(client.doc, { method: 'get', path: '/me' }),
      );
      await labelBecomes(documentId, me, 'GET /me');
      const { markdown } = await service.read(f.member.id, params, 'api_spec', {
        tags: ['saves'],
      });
      expect(markdown).toContain('## POST /saves ');
      expect(markdown).not.toContain('GET /me');

      await expect(
        service.read(f.outsider.id, params, 'api_spec'),
      ).rejects.toMatchObject({ status: NOT_FOUND });
      const names = await callProject(
        f,
        `${key}/wikilink-names`,
        f.outsider.cookie,
      );
      expect(names.status).toBe(NOT_FOUND);
      client.close();
    },
    TEST_TIMEOUT_MS,
  );
});

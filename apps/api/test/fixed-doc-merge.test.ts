import {
  addApiEndpoint,
  addEnvironment,
  addEnvVar,
  markdownTextOf,
  selectEnvironment,
  updateApiEndpoint,
  updateEnvVar,
} from '@polaris/doc-model';
import { SseEntity } from '@polaris/schema';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  type CollabClient,
  connect,
  waitFor,
} from './support/collab-client.ts';
import {
  appendBody,
  bodyBecomes,
  newDoc,
  STORE_TIMEOUT_MS,
} from './support/dev-doc-body.ts';
import { freshProject } from './support/dev-doc-fixture.ts';
import { idOf, openFixedDoc } from './support/fixed-doc-fixture.ts';
import {
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const TEST_TIMEOUT_MS = 60_000;
const EXAMPLE = 'example-of-b';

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

afterEach(() => {
  vi.restoreAllMocks();
});

const tenant = () => testDb.db.tenant(f.workspaceId);

const renderBecomes = (documentId: string, text: string) =>
  waitFor(async () => {
    const row = await tenant().documentRender.findUnique({
      where: { documentId },
    });
    return row?.content.includes(text);
  }, STORE_TIMEOUT_MS);

const pendingOf = async (documentId: string, itemKey: string) =>
  (await tenant().anchor.findFirst({ where: { documentId, itemKey } }))
    ?.pendingNames;

const rename = (client: CollabClient, id: string, path: string) =>
  idOf(updateApiEndpoint(client.doc, id, { path }));

describe('두 사람의 편집이 겹친 환경 · 배포(AC-CM-07)', () => {
  it(
    '비밀 전환과 예시 입력이 겹쳐도 저장되고, 예시만 비고 다른 편집은 남는다',
    async () => {
      const key = await freshProject(f, 'M');
      const a = await openFixedDoc(f, key, 'environment');
      const { documentId } = a;
      const variable = idOf(addEnvVar(a.client.doc, { name: 'DATABASE_URL' }));
      await renderBecomes(documentId, 'DATABASE_URL');
      const b = await connect(auth.baseUrl, documentId, f.member.cookie);

      // 서로의 변경을 받기 전에 한 번에 쓴다
      idOf(updateEnvVar(a.client.doc, variable, { secret: true }));
      idOf(updateEnvVar(b.doc, variable, { example: EXAMPLE }));
      addEnvironment(b.doc, { name: 'staging' });
      markdownTextOf(a.client.doc).insert(0, '금요일에 배포한다.');

      await renderBecomes(documentId, '비밀(값은 저장하지 않음)');
      await renderBecomes(documentId, 'staging');
      await renderBecomes(documentId, '금요일에 배포한다.');
      await waitFor(() => selectEnvironment(b.doc).envVars[0]?.example === '');
      expect(a.client.stateless.join()).not.toContain('store_rejected');
      a.client.close();
      b.close();

      const stored = await tenant().documentContent.findUniqueOrThrow({
        where: { documentId },
      });
      expect(Buffer.from(stored.state).includes(EXAMPLE)).toBe(false);
      const again = await connect(auth.baseUrl, documentId, f.member.cookie);
      const { environments, envVars } = selectEnvironment(again.doc);
      expect(environments.map(({ name }) => name)).toEqual(['staging']);
      expect(envVars[0]).toMatchObject({ secret: true, example: '' });
      again.close();
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '설명 글의 제목이 바뀌면 위키링크 대상을 다시 읽으라고 알린다',
    async () => {
      const key = await freshProject(f, 'H');
      const { client, devDocId, documentId } = await openFixedDoc(
        f,
        key,
        'environment',
      );
      const publish = vi.spyOn(auth.app.get(RealtimeBus), 'publish');
      const told = () =>
        publish.mock.calls
          .flatMap(([, ...changes]) => changes)
          .filter(
            ({ entity, id }) =>
              entity === SseEntity.enum.dev_doc && id === devDocId,
          ).length;
      markdownTextOf(client.doc).insert(0, '## 배포 순서\n');
      await renderBecomes(documentId, '배포 순서');
      await waitFor(() => told() === 1);
      const text = markdownTextOf(client.doc);
      text.insert(text.length, '제목이 아닌 글');
      await renderBecomes(documentId, '제목이 아닌 글');
      expect(told()).toBe(1);
      client.close();
    },
    TEST_TIMEOUT_MS,
  );
});

describe('고정 문서 항목 이름 변경의 링크 수정', () => {
  async function setup(prefix: string) {
    const key = await freshProject(f, prefix);
    const { client, documentId } = await openFixedDoc(f, key, 'api_spec');
    const add = (path: string) =>
      idOf(addApiEndpoint(client.doc, { method: 'get', path }));
    const [a, b] = [add('/a'), add('/b')];
    await renderBecomes(documentId, 'GET /b');
    const plan = await newDoc(f, key, '계획');
    const body = plan.documents.human!;
    await appendBody(f, body, '\n[[API 명세#GET /a|A]] [[API 명세#GET /b|B]]');
    return { client, documentId, a, b, body };
  }

  it(
    '링크가 든 문서의 저장이 거부되면 옛 이름을 남기고 다음 저장이 다시 고친다',
    async () => {
      const { client, documentId, a, b, body } = await setup('F');
      const replace = vi
        .spyOn(auth.app.get(LiveDocuments), 'replace')
        .mockResolvedValueOnce({ ok: false, paths: ['items'] });
      rename(client, a, '/a2');
      await waitFor(() => replace.mock.calls.length === 1, STORE_TIMEOUT_MS);
      expect(await pendingOf(documentId, a)).toEqual(['GET /a']);

      updateApiEndpoint(client.doc, b, { summary: '다음 저장' });
      await bodyBecomes(
        f,
        body,
        '[[API 명세#GET /a2|A]] [[API 명세#GET /b|B]]',
      );
      await waitFor(
        async () => (await pendingOf(documentId, a))?.length === 0,
        STORE_TIMEOUT_MS,
      );
      client.close();
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '한 저장에서 두 항목이 이름을 맞바꾸면 링크도 각자의 항목을 따라간다',
    async () => {
      const { client, documentId, a, b, body } = await setup('S');
      client.doc.transact(() => {
        rename(client, a, '/swap');
        rename(client, b, '/a');
        rename(client, a, '/b');
      });
      await bodyBecomes(f, body, '[[API 명세#GET /b|A]] [[API 명세#GET /a|B]]');
      await waitFor(
        async () =>
          (await pendingOf(documentId, a))?.length === 0 &&
          (await pendingOf(documentId, b))?.length === 0,
        STORE_TIMEOUT_MS,
      );
      client.close();
    },
    TEST_TIMEOUT_MS,
  );
});

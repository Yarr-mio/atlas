import {
  addArchitectureArrow,
  addArchitectureNode,
  addEnvironment,
  addEnvVar,
  markdownTextOf,
  selectArchitecture,
  selectEnvironment,
  selectMarkdown,
} from '@polaris/doc-model';
import type { FixedDevDocKind } from '@polaris/schema';
import { Logger } from '@nestjs/common';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type * as Y from 'yjs';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import { STORE_TIMEOUT_MS } from './support/dev-doc-body.ts';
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
/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const FAKE_KEY = ['sk', 'live', 'a1b2c3d4e5'].join('_');
const FAKE_PASSWORD = 'hunter42';
const FAKE_URL = `postgres://atlas:${FAKE_PASSWORD}@db.internal:5432/atlas`;
const FAKE_SITE = `https://atlas:${FAKE_PASSWORD}@atlas.app`;
const KEPT = '금요일에 배포한다.';
const RUNBOOK = `${KEPT} ${FAKE_KEY} ${FAKE_URL} DB_PASSWORD=${FAKE_PASSWORD}`;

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

/** 문서를 채우고 저장될 때까지 기다린 뒤, 다시 연 문서와 AI용 Markdown을 돌려준다 */
async function storeWith(
  { kind, prefix }: { kind: FixedDevDocKind; prefix: string },
  fill: (doc: Y.Doc) => void,
) {
  const key = await freshProject(f, prefix);
  const { client, documentId } = await openFixedDoc(f, key, kind);
  fill(client.doc);
  markdownTextOf(client.doc).insert(0, RUNBOOK);
  const db = testDb.db.tenant(f.workspaceId);
  const where = { documentId };
  await waitFor(async () => {
    const row = await db.documentRender.findUnique({ where });
    return row?.content.includes(KEPT);
  }, STORE_TIMEOUT_MS);
  expect(client.stateless.join()).not.toContain('store_rejected');
  client.close();
  const again = await connect(auth.baseUrl, documentId, f.member.cookie);
  again.close();
  const { content } = await db.documentRender.findUniqueOrThrow({ where });
  return { doc: again.doc, render: content };
}

/** 지우지도 거부하지도 않는다. 넣은 사람의 화면이 경고한다 */
describe('비밀 값이 든 문서(AC-CM-07)', () => {
  it(
    '환경 · 배포: 적은 그대로 저장되고, 다시 열어도 AI용 Markdown에서도 같다. 로그에는 남지 않는다',
    async () => {
      const logs = (['log', 'warn', 'error', 'debug'] as const).map((level) =>
        vi.spyOn(Logger.prototype, level),
      );
      const { doc, render } = await storeWith(
        { kind: 'environment', prefix: 'SE' },
        (live) => {
          idOf(
            addEnvironment(live, {
              name: 'prod',
              url: FAKE_SITE,
              deployMethod: `배포 ${FAKE_KEY}`,
            }),
          );
          idOf(
            addEnvVar(live, {
              name: 'DATABASE_URL',
              example: FAKE_URL,
              description: FAKE_KEY,
            }),
          );
        },
      );
      const { environments, envVars } = selectEnvironment(doc);
      expect(environments[0]).toMatchObject({
        url: FAKE_SITE,
        deployMethod: `배포 ${FAKE_KEY}`,
      });
      expect(envVars[0]).toMatchObject({
        example: FAKE_URL,
        description: FAKE_KEY,
      });
      expect(selectMarkdown(doc)).toBe(RUNBOOK);
      expect(render).toContain(RUNBOOK);
      expect(render).toContain(FAKE_URL);
      const logged = JSON.stringify(logs.flatMap(({ mock }) => mock.calls));
      expect(logged).not.toContain(FAKE_KEY);
      expect(logged).not.toContain(FAKE_PASSWORD);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '아키텍처 개요: 노드 이름 · 설명 · 화살표 라벨 · 글이 적은 그대로 저장된다',
    async () => {
      const at = { x: 0, y: 0 };
      const { doc } = await storeWith(
        { kind: 'architecture', prefix: 'SA' },
        (live) => {
          const api = idOf(
            addArchitectureNode(
              live,
              { name: FAKE_KEY, description: FAKE_URL },
              at,
            ),
          );
          const web = idOf(addArchitectureNode(live, { name: 'web' }, at));
          idOf(
            addArchitectureArrow(live, { from: web, to: api, label: FAKE_KEY }),
          );
        },
      );
      const { nodes, arrows } = selectArchitecture(doc);
      expect(nodes[0]).toMatchObject({ name: FAKE_KEY, description: FAKE_URL });
      expect(arrows[0]?.label).toBe(FAKE_KEY);
      expect(selectMarkdown(doc)).toBe(RUNBOOK);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '명령을 거치지 않고 들어온 비밀 변수의 예시도 저장을 막지 않는다',
    async () => {
      const { doc, render } = await storeWith(
        { kind: 'environment', prefix: 'SX' },
        (live) => {
          const id = idOf(addEnvVar(live, { name: 'API_KEY', secret: true }));
          live
            .getMap<Y.Map<string>>('items')
            .get(id)!
            .set('example', FAKE_PASSWORD);
        },
      );
      expect(selectEnvironment(doc).envVars[0]).toMatchObject({
        secret: true,
        example: '',
      });
      expect(render).not.toContain(`예시: ${FAKE_PASSWORD}`);
    },
    TEST_TIMEOUT_MS,
  );
});

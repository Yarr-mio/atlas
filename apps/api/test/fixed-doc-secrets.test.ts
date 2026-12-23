import {
  addArchitectureNode,
  addEnvironment,
  addEnvVar,
  markdownTextOf,
  selectArchitecture,
  selectEnvironment,
  selectMarkdown,
} from '@polaris/doc-model';
import {
  type FixedDevDocKind,
  SECRET_REMOVED_MARK as MARK,
} from '@polaris/schema';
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
import * as Y from 'yjs';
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
/** 저장할 때 NUL이 빠지면 온전한 키가 된다 */
const SPLIT_KEY = [...FAKE_KEY].join('\0');
const FAKE_SITE = `https://atlas:${FAKE_PASSWORD}@atlas.app`;
const VARIABLE = 'PORT';
const KEPT = '금요일에 배포한다.';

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

/** 명령을 거치지 않고 칸에 바로 쓴다(고친 클라이언트가 협업 연결로 보내는 것과 같다) */
const write = (doc: Y.Doc, id: string, cells: Record<string, string>) =>
  doc.transact(() => {
    const item = doc.getMap<Y.Map<string>>('items').get(id)!;
    for (const [key, value] of Object.entries(cells)) {
      item.set(key, value);
    }
  });

/** 이 문서에 대해 서버가 남긴 것 전부: 본문 상태 · 사본 · AI용 Markdown · anchor · 변경 이력 · 버전 */
async function storedText(documentId: string): Promise<string> {
  const db = testDb.db.tenant(f.workspaceId);
  const where = { documentId };
  const content = await db.documentContent.findUniqueOrThrow({ where });
  const versions = await db.documentVersion.findMany({ where });
  const rest = [
    content.markdown,
    await db.documentRender.findUnique({ where }),
    await db.anchor.findMany({ where }),
    await db.documentChange.findMany({ where }),
  ];
  const states = [content, ...versions].map(({ state }) =>
    Buffer.from(state).toString(),
  );
  return states.join().replaceAll('\0', '') + JSON.stringify(rest);
}

/** 문서를 채우고 저장될 때까지 기다린 뒤, 남은 것 전부와 다시 연 문서를 돌려준다 */
async function storeWith(
  { kind, prefix }: { kind: FixedDevDocKind; prefix: string },
  fill: (doc: Y.Doc) => void,
) {
  const key = await freshProject(f, prefix);
  const { client, documentId } = await openFixedDoc(f, key, kind);
  fill(client.doc);
  markdownTextOf(client.doc).insert(0, `${KEPT} ${FAKE_KEY} ${FAKE_URL}`);
  await waitFor(async () => {
    const row = await testDb.db
      .tenant(f.workspaceId)
      .documentRender.findUnique({
        where: { documentId },
      });
    return row?.content.includes(KEPT);
  }, STORE_TIMEOUT_MS);
  await waitFor(() => selectMarkdown(client.doc).includes(MARK));
  expect(client.stateless.join()).not.toContain('store_rejected');
  client.close();
  const again = await connect(auth.baseUrl, documentId, f.member.cookie);
  again.close();
  return { stored: await storedText(documentId), doc: again.doc };
}

describe('협업 연결로 바로 들어온 비밀 값(AC-CM-07)', () => {
  it(
    '환경 · 배포: 비밀 부분만 지우고 나머지는 저장한다. 로그에도 남지 않는다',
    async () => {
      const logs = (['log', 'warn', 'error', 'debug'] as const).map((level) =>
        vi.spyOn(Logger.prototype, level),
      );
      const { stored, doc } = await storeWith(
        { kind: 'environment', prefix: 'SE' },
        (live) => {
          const prod = idOf(addEnvironment(live, { name: 'prod' }));
          const variable = idOf(addEnvVar(live, { name: 'DATABASE_URL' }));
          const split = idOf(addEnvVar(live, { name: 'SPLIT' }));
          write(live, prod, { deployMethod: `배포 ${FAKE_KEY}` });
          write(live, variable, { example: FAKE_URL, description: FAKE_KEY });
          write(live, split, { example: SPLIT_KEY, description: SPLIT_KEY });
          markdownTextOf(live).insert(0, ` ${SPLIT_KEY}`);
        },
      );
      for (const secret of [FAKE_KEY, FAKE_PASSWORD]) {
        expect(stored.includes(secret)).toBe(false);
        expect(
          JSON.stringify(logs.flatMap(({ mock }) => mock.calls)),
        ).not.toContain(secret);
      }
      const { environments, envVars } = selectEnvironment(doc);
      expect(environments[0]?.deployMethod).toBe(`배포 ${MARK}`);
      expect(envVars[0]).toMatchObject({ example: '', description: MARK });
      expect(envVars[1]).toMatchObject({ example: '', description: MARK });
      expect(selectMarkdown(doc)).toBe(
        `${KEPT} ${MARK} postgres://atlas:${MARK}@db.internal:5432/atlas ${MARK}`,
      );
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '아키텍처 개요: 노드 이름(anchor) · 설명 · 글에 남지 않는다',
    async () => {
      const { stored, doc } = await storeWith(
        { kind: 'architecture', prefix: 'SA' },
        (live) => {
          const at = { x: 0, y: 0 };
          const node = idOf(addArchitectureNode(live, { name: 'api' }, at));
          write(live, node, { name: FAKE_KEY, description: FAKE_URL });
        },
      );
      expect(stored.includes(FAKE_KEY)).toBe(false);
      expect(stored.includes(FAKE_PASSWORD)).toBe(false);
      expect(selectArchitecture(doc).nodes[0]?.name).toBe('비밀 값 지움');
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '같은 때 팀원이 쓴 글은 남고, ⌘Z로 비밀이 되살아나도 다음 저장에서 다시 지운다',
    async () => {
      const key = await freshProject(f, 'SU');
      const { client, documentId } = await openFixedDoc(f, key, 'environment');
      const mate = await connect(auth.baseUrl, documentId, f.member.cookie);
      const { doc } = client;
      const text = markdownTextOf(doc);
      const prod = idOf(addEnvironment(doc, { name: 'prod' }));
      await waitFor(
        () => selectEnvironment(mate.doc).environments.length === 1,
      );

      // 서로의 변경을 받기 전에 한 번에 쓴다
      text.insert(0, `키 ${FAKE_KEY} 끝`);
      write(doc, prod, { deployMethod: FAKE_KEY });
      markdownTextOf(mate.doc).insert(0, KEPT);
      addEnvVar(mate.doc, { name: VARIABLE });
      const masked = () =>
        [doc, mate.doc].every(
          (each) =>
            selectMarkdown(each).includes(`키 ${MARK} 끝`) &&
            selectMarkdown(each).includes(KEPT) &&
            selectEnvironment(each).environments[0]?.deployMethod === MARK &&
            selectEnvironment(each).envVars[0]?.name === VARIABLE,
        );
      await waitFor(masked, STORE_TIMEOUT_MS);

      const undo = new Y.UndoManager([doc.getMap('items'), text], {
        captureTimeout: 0,
      });
      const typed = `다시 ${FAKE_KEY}`;
      doc.transact(() => {
        text.insert(0, typed);
        doc.getMap<Y.Map<string>>('items').get(prod)!.set('url', FAKE_SITE);
      });
      doc.transact(() => {
        text.delete(0, typed.length);
        doc.getMap<Y.Map<string>>('items').get(prod)!.set('url', '');
      });
      undo.undo();
      expect(selectMarkdown(doc)).toContain(FAKE_KEY);
      expect(selectEnvironment(doc).environments[0]?.url).toBe(FAKE_SITE);
      await waitFor(
        () =>
          selectMarkdown(mate.doc).includes(`다시 ${MARK}`) &&
          !selectEnvironment(mate.doc).environments[0]?.url.includes(
            FAKE_PASSWORD,
          ),
        STORE_TIMEOUT_MS,
      );
      undo.destroy();
      client.close();
      mate.close();

      await waitFor(async () => {
        const stored = await storedText(documentId);
        return stored.includes(`다시 ${MARK}`);
      }, STORE_TIMEOUT_MS);
      const stored = await storedText(documentId);
      for (const secret of [FAKE_KEY, FAKE_PASSWORD]) {
        expect(stored.includes(secret)).toBe(false);
        expect(client.stateless.join()).not.toContain(secret);
      }
      const again = await connect(auth.baseUrl, documentId, f.member.cookie);
      expect(selectMarkdown(again.doc)).toContain(`다시 ${MARK}`);
      expect(selectMarkdown(again.doc)).toContain(`키 ${MARK} 끝`);
      expect(selectMarkdown(again.doc)).toContain(KEPT);
      again.close();
    },
    TEST_TIMEOUT_MS,
  );
});

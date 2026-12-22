import {
  type DevDocProperties,
  type RenameDevDocResult,
  SseEntity,
} from '@polaris/schema';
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
import { DevDocLinkRenameService } from '@/modules/dev-doc/dev-doc-link-rename.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  appendBody,
  backlinkIds,
  bodyBecomes,
  newDoc,
  STORE_TIMEOUT_MS,
  storedMarkdown,
} from './support/dev-doc-body.ts';
import {
  callProject,
  callRenameDevDoc,
  freshProject,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  CREATED,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const NO_CONTENT = 204;
const REWRITE_FAILED = '링크 수정 실패(주입)';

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

async function rename(
  key: string,
  devDocId: string,
  title: string,
): Promise<RenameDevDocResult> {
  const response = await callRenameDevDoc(f, key, devDocId, title);
  expect(response.status).toBe(OK);
  return (await response.json()) as RenameDevDocResult;
}

function failRewritesOnce() {
  return vi
    .spyOn(auth.app.get(DevDocLinkRenameService), 'rewrite')
    .mockRejectedValueOnce(new Error(REWRITE_FAILED));
}

const DEV_DOCUMENT = 'dev_document';
const STORED_MARK = '저장 확인';

function moveToTrash(key: string, targetId: string) {
  return callProject(f, `${key}/trash`, f.member.cookie, {
    method: 'POST',
    body: { kind: DEV_DOCUMENT, targetId },
  });
}

describe('이름 변경 복구(W11 결정 3)', () => {
  it(
    '다시 시도할 때 남은 옛 이름을 휴지통에 있는 다른 문서가 가지고 있으면 그 이름의 링크는 고치지 않는다(#283 권함)',
    async () => {
      const key = await freshProject(f, 'T');
      const target = await newDoc(f, key, '에이 문서');
      const oldName = target.fileName;
      failRewritesOnce();
      const renamed = await rename(key, target.id, '비 문서');
      expect(renamed.linksRewritten).toBe(false);

      const twin = await newDoc(f, key, '에이 문서');
      expect(twin.fileName).toBe(oldName);
      const source = await newDoc(f, key, '출발');
      const body = source.documents.human!;
      await appendBody(f, body, `\n[[${oldName}]]`);
      expect((await moveToTrash(key, twin.id)).status).toBe(CREATED);

      const retried = await rename(key, target.id, '비 문서');
      expect(retried.linksRewritten).toBe(true);
      // 다시 시도가 링크를 고쳤다면 그 뒤에 저장된 본문에 함께 들어 있다
      await appendBody(f, body, `\n${STORED_MARK}`);
      expect(await bodyBecomes(f, body, STORED_MARK)).toBe(true);
      const stored = await storedMarkdown(f, body);
      expect(stored).toContain(`[[${oldName}]]`);
      expect(stored).not.toContain(`[[${renamed.fileName}]]`);
      const row = await tenant().devDoc.findUniqueOrThrow({
        where: { id: target.id },
        select: { pendingLinkNames: true },
      });
      expect(row.pendingLinkNames).toEqual([]);
    },
    STORE_TIMEOUT_MS * 3,
  );

  it(
    '링크 수정이 실패하면 이름은 바뀐 채 linksRewritten false, 같은 이름으로 다시 요청하면 고친다',
    async () => {
      const key = await freshProject(f, 'R');
      const target = await newDoc(f, key, '옛 이름');
      const source = await newDoc(f, key, '출발');
      const body = source.documents.human!;
      await appendBody(f, body, `\n[[${target.fileName}]]`);
      failRewritesOnce();

      const failed = await rename(key, target.id, '새 이름');
      expect(failed).toMatchObject({ title: '새 이름', linksRewritten: false });
      const row = await tenant().devDoc.findUniqueOrThrow({
        where: { id: target.id },
        select: { pendingLinkNames: true },
      });
      expect(row.pendingLinkNames).toEqual([target.fileName]);

      const retried = await rename(key, target.id, '새 이름');
      expect(retried).toMatchObject({
        fileName: failed.fileName,
        linksRewritten: true,
      });
      expect(await bodyBecomes(f, body, `[[${failed.fileName}]]`)).toBe(true);
      const cleared = await tenant().devDoc.findUniqueOrThrow({
        where: { id: target.id },
        select: { pendingLinkNames: true },
      });
      expect(cleared.pendingLinkNames).toEqual([]);
    },
    STORE_TIMEOUT_MS * 2,
  );

  it(
    'a → b가 실패한 채 c로 바꾸면 a · b를 가리키던 링크가 모두 c로 고쳐진다',
    async () => {
      const key = await freshProject(f, 'C');
      const target = await newDoc(f, key, '에이');
      const toA = await newDoc(f, key, 'a를 건 문서');
      const toB = await newDoc(f, key, 'b를 건 문서');
      await appendBody(f, toA.documents.human!, `\n[[${target.fileName}]]`);
      failRewritesOnce();
      const b = await rename(key, target.id, '비');
      expect(b.linksRewritten).toBe(false);
      await appendBody(f, toB.documents.human!, `\n[[${b.fileName}]]`);

      const c = await rename(key, target.id, '씨');

      expect(c.linksRewritten).toBe(true);
      expect(
        await bodyBecomes(f, toA.documents.human!, `[[${c.fileName}]]`),
      ).toBe(true);
      expect(
        await bodyBecomes(f, toB.documents.human!, `[[${c.fileName}]]`),
      ).toBe(true);
      expect((await backlinkIds(f, key, target.id)).sort()).toEqual(
        [toA.id, toB.id].sort(),
      );
    },
    STORE_TIMEOUT_MS * 3,
  );
  it(
    '실패한 사이 새 문서가 옛 이름을 차지하면, 다시 시도해도 그 이름의 링크는 새 문서에 남는다',
    async () => {
      const key = await freshProject(f, 'Y');
      const target = await newDoc(f, key, '빼앗길 이름');
      failRewritesOnce();
      const renamed = await rename(key, target.id, '바뀐 이름');
      expect(renamed.linksRewritten).toBe(false);
      const claimer = await newDoc(f, key, '빼앗길 이름');
      expect(claimer.fileName).toBe(target.fileName);
      const source = await newDoc(f, key, '새 문서를 건 문서');
      const body = source.documents.human!;
      await appendBody(f, body, `\n[[${claimer.fileName}]]`);

      const retried = await rename(key, target.id, '바뀐 이름');

      expect(retried.linksRewritten).toBe(true);
      expect(await backlinkIds(f, key, claimer.id)).toEqual([source.id]);
      const row = await tenant().devDoc.findUniqueOrThrow({
        where: { id: target.id },
        select: { pendingLinkNames: true },
      });
      expect(row.pendingLinkNames).toEqual([]);
      const stored = await tenant().documentContent.findUnique({
        where: { documentId: body },
        select: { markdown: true },
      });
      expect(stored?.markdown).toContain(`[[${claimer.fileName}]]`);
      expect(stored?.markdown).not.toContain(renamed.fileName);
    },
    STORE_TIMEOUT_MS * 2,
  );
});

describe('깨진 속성 · 링크 실시간(W11 결정 2)', () => {
  it('자유 속성이 깨진 문서가 있어도 트리 · 속성 패널이 열리고 기본값으로 읽는다', async () => {
    const key = await freshProject(f, 'B');
    const broken = await newDoc(f, key, '깨진 문서');
    const odd = await newDoc(f, key, '칸만 깨진 문서');
    await tenant().devDoc.update({
      where: { id: broken.id },
      data: { properties: 'oops' },
    });
    await tenant().devDoc.update({
      where: { id: odd.id },
      data: { properties: { status: 'weird', tags: 'x' } },
    });

    const tree = await readTree(f, key);
    const docs = tree.branches.flatMap((branch) => branch.docs);
    expect(docs.find(({ id }) => id === broken.id)?.status).toBeNull();
    for (const id of [broken.id, odd.id]) {
      const response = await callProject(
        f,
        `${key}/dev-docs/${id}/properties`,
        f.member.cookie,
      );
      expect(response.status).toBe(OK);
      expect(await response.json()).toMatchObject({
        status: null,
        tags: [],
      } satisfies Partial<DevDocProperties>);
    }
  });

  it('외부 링크를 붙이거나 떼면 dev_doc SSE를 보낸다', async () => {
    const key = await freshProject(f, 'S');
    const doc = await newDoc(f, key, '링크 문서');
    const publish = vi.spyOn(auth.app.get(RealtimeBus), 'publish');
    const path = `${key}/dev-docs/${doc.id}/external-links`;
    const devDocEvents = () =>
      publish.mock.calls.filter(([, ...changes]) =>
        changes.some(
          (event) =>
            event.entity === SseEntity.enum.dev_doc && event.id === doc.id,
        ),
      ).length;

    const added = await callProject(f, path, f.member.cookie, {
      method: 'POST',
      body: { url: 'https://github.com/org/web/pull/7' },
    });
    expect(added.status).toBe(CREATED);
    expect(devDocEvents()).toBe(1);
    const { id } = (await added.json()) as { id: string };
    const removed = await callProject(f, `${path}/${id}`, f.member.cookie, {
      method: 'DELETE',
    });
    expect(removed.status).toBe(NO_CONTENT);
    expect(devDocEvents()).toBe(2);
  });
});

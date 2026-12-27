import {
  type DevDocHead,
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
  injectRewriteFailures();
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

async function readHead(key: string, devDocId: string): Promise<DevDocHead> {
  const response = await callProject(
    f,
    `${key}/dev-docs/${devDocId}`,
    f.member.cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as DevDocHead;
}

/** 링크 수정을 한 번 실패시킬 옛 파일명 */
const failingNames = new Set<string>();

/** failingNames에 든 이름의 링크 수정만 한 번 실패시킨다. 함께 도는 다른 테스트의 이름 변경은 그대로 둔다 */
function injectRewriteFailures(): void {
  const links = auth.app.get(DevDocLinkRenameService);
  const rewrite = links.rewrite.bind(links);
  links.rewrite = (rename) =>
    failingNames.delete(rename.from)
      ? Promise.reject(new Error(REWRITE_FAILED))
      : rewrite(rename);
}

const DEV_DOCUMENT = 'dev_document';

function moveToTrash(key: string, targetId: string) {
  return callProject(f, `${key}/trash`, f.member.cookie, {
    method: 'POST',
    body: { kind: DEV_DOCUMENT, targetId },
  });
}

describe.concurrent('이름 변경 복구(W11 결정 3)', () => {
  it(
    '휴지통에 같은 파일명 문서가 있어도 보통 이름 바꾸기는 본문 링크 · 백링크를 새 이름으로 고친다(#295 리뷰)',
    async () => {
      const key = await freshProject(f, 'T');
      const trashed = await newDoc(f, key, '회의록');
      expect((await moveToTrash(key, trashed.id)).status).toBe(CREATED);
      const target = await newDoc(f, key, '회의록');
      expect(target.fileName).toBe(trashed.fileName);
      const source = await newDoc(f, key, '출발');
      const body = source.documents.human!;
      await appendBody(f, body, `\n[[${target.fileName}]]`);
      expect(await bodyBecomes(f, body, `[[${target.fileName}]]`)).toBe(true);

      const renamed = await rename(key, target.id, '바뀐 회의록');

      expect(renamed.linksRewritten).toBe(true);
      expect(await bodyBecomes(f, body, `[[${renamed.fileName}]]`)).toBe(true);
      expect(await backlinkIds(f, key, target.id)).toEqual([source.id]);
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
      failingNames.add(target.fileName);

      const failed = await rename(key, target.id, '새 이름');
      expect(failed).toMatchObject({ title: '새 이름', linksRewritten: false });
      expect((await readHead(key, target.id)).linksPending).toBe(true);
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
      expect((await readHead(key, target.id)).linksPending).toBe(false);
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
      failingNames.add(target.fileName);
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
      failingNames.add(target.fileName);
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

describe('이름 변경 알림(W12-fix4)', () => {
  it('이름을 바꾸거나 다시 시도하면 링크를 고친 뒤에 dev_doc SSE를 보낸다', async () => {
    const key = await freshProject(f, 'N');
    const doc = await newDoc(f, key, '알릴 문서');
    const pendingAtPublish: Promise<boolean>[] = [];
    const bus = auth.app.get(RealtimeBus);
    const original = bus.publish.bind(bus);
    vi.spyOn(bus, 'publish').mockImplementation((workspaceId, ...changes) => {
      if (changes.some(({ id }) => id === doc.id)) {
        pendingAtPublish.push(
          readHead(key, doc.id).then(({ linksPending }) => linksPending),
        );
      }
      original(workspaceId, ...changes);
    });

    const renamed = await rename(key, doc.id, '바뀐 문서');
    expect(await Promise.all(pendingAtPublish)).toEqual([false]);

    failingNames.add(renamed.fileName);
    await rename(key, doc.id, '또 바뀐 문서');
    expect(await Promise.all(pendingAtPublish)).toEqual([false, true]);
    await rename(key, doc.id, '또 바뀐 문서');
    expect(await Promise.all(pendingAtPublish)).toEqual([false, true, false]);
  });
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

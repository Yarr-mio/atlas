import { addPrdRow, setPrdCell, toDocumentJson } from '@polaris/doc-model';
import type { VersionList } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { CollabServer } from '@/collab/collab.server.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import {
  injectStoreFailures,
  type StoreFailures,
} from './support/store-failures.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import { VersionFixture, type VersionTeam } from './support/version-fixture.ts';

const TEST_TIMEOUT_MS = 30_000;
/** DocumentStoreService가 저장 한 번에 시도하는 수 */
const STORE_ATTEMPTS = 3;
/** 내리기 전 저장이 두 번 실패하면 마지막 시도까지 0.4초를 기다린다. 그사이에 다른 저장을 끝낸다 */
const UNLOAD_FAILURES = 2;
const OK = 200;
const CREATED = 201;
const FIRST = '첫 편집';
const SECOND = '둘째 편집';
const LABEL = '1.0.1';

let fx: VersionFixture;
let failures: StoreFailures;

beforeAll(async () => {
  fx = await VersionFixture.start(() => true);
  failures = injectStoreFailures(fx.auth.app);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await fx.stop();
});

function addRequirement(doc: Y.Doc, title: string): void {
  const rowId = randomUUID();
  addPrdRow(doc, 'functional', undefined, () => rowId);
  setPrdCell(doc, { rowId, column: 'title' }, title);
}

/** 저장된 상태에 있는 편집 */
function editsIn(state: Uint8Array): string[] {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  const json = JSON.stringify(toDocumentJson(doc));
  return [FIRST, SECOND].filter((title) => json.includes(title));
}

function tenantOf({ target }: VersionTeam) {
  return fx.testDb.db.tenant(target.workspaceId);
}

async function savedEdits(owner: VersionTeam): Promise<string[]> {
  const { state } = await tenantOf(owner).documentContent.findUniqueOrThrow({
    where: { documentId: owner.target.documentId },
  });
  return editsIn(state);
}

/** 협업 서버가 메모리에 올려 둔 문서 */
function loadedDocument({ app }: AuthApp, { target }: VersionTeam) {
  return app.get(CollabServer).hocuspocus.documents.get(target.documentId);
}

function unloaded(auth: AuthApp, owner: VersionTeam) {
  return waitFor(() => !loadedDocument(auth, owner));
}

/** 첫 편집의 저장이 끝내 실패한 채 마지막 탭을 닫아, 내리기 전 저장이 다시 시도를 기다리게 한다 */
async function unloadWhileRetrying(
  owner: VersionTeam,
  auth = fx.auth,
  injected = failures,
): Promise<void> {
  const { documentId } = owner.target;
  const tab = await connect(auth.baseUrl, documentId, owner.cookie);
  injected.failNext(documentId, STORE_ATTEMPTS + UNLOAD_FAILURES);
  addRequirement(tab.doc, FIRST);
  await waitFor(() => injected.failed() === STORE_ATTEMPTS);
  await waitFor(() => !loadedDocument(auth, owner)?.saveMutex.isLocked());
  tab.close();
  await waitFor(() => injected.failed() === STORE_ATTEMPTS + UNLOAD_FAILURES);
}

describe('문서를 내리기 전 저장이 다시 시도하는 사이 (W12-10)', () => {
  it(
    '서버가 쓴 내용이 남는다',
    async () => {
      const owner = await fx.team();
      await fx.save(owner);
      await unloadWhileRetrying(owner);
      const { target, userId } = owner;
      const result = await fx.auth.app.get(LiveDocuments).replace({
        target,
        userId,
        write: (doc) => addRequirement(doc, SECOND),
      });
      expect(result).toEqual({ ok: true });
      await unloaded(fx.auth, owner);
      expect(await savedEdits(owner)).toEqual([FIRST, SECOND]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '잠깐 연 탭에서 고친 내용이 남는다',
    async () => {
      const owner = await fx.team();
      await fx.save(owner);
      await unloadWhileRetrying(owner);
      const tab = await connect(
        fx.auth.baseUrl,
        owner.target.documentId,
        owner.cookie,
      );
      addRequirement(tab.doc, SECOND);
      await waitFor(() => !tab.provider.hasUnsyncedChanges);
      tab.close();
      await unloaded(fx.auth, owner);
      expect(await savedEdits(owner)).toEqual([FIRST, SECOND]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '복원한 내용이 남는다',
    async () => {
      const owner = await fx.team();
      await fx.save(owner);
      await fx.tag(owner, { label: LABEL });
      const list = await fx.call(owner, 'versions');
      const [version] = ((await list.json()) as VersionList).items;
      await unloadWhileRetrying(owner);
      const restored = await fx.call(owner, `versions/${version?.id}/restore`, {
        body: {},
      });
      expect(restored.status).toBe(OK);
      await unloaded(fx.auth, owner);
      expect(await savedEdits(owner)).toEqual([]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '태그에서 저장하지 못한 편집이 빠지지 않는다',
    async () => {
      const owner = await fx.team();
      await fx.save(owner);
      await unloadWhileRetrying(owner);
      // 저장을 기다리라고 거절하든 저장을 끝내고 달든, 달린 태그에는 편집이 있어야 한다
      await waitFor(async () => {
        const res = await fx.call(owner, 'versions', {
          body: { label: LABEL },
        });
        return res.status === CREATED;
      });
      const version = await tenantOf(owner).documentVersion.findFirstOrThrow({
        where: { documentId: owner.target.documentId },
      });
      expect(editsIn(version.state)).toEqual([FIRST]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '서버를 끄면 저장을 마치고 멈춤 없이 꺼진다',
    async () => {
      const owner = await fx.team();
      await fx.save(owner);
      const auth = await startAuthApp(fx.testDb.databaseUrl);
      await unloadWhileRetrying(owner, auth, injectStoreFailures(auth.app));
      await auth.app.close();
      expect(await savedEdits(owner)).toEqual([FIRST]);
    },
    TEST_TIMEOUT_MS,
  );
});

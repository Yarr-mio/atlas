import { Logger } from '@nestjs/common';
import { addPrdRow, setPrdCell, toDocumentJson } from '@polaris/doc-model';
import type { VersionList } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { CollabServer } from '@/collab/collab.server.ts';
import { LiveDocuments } from '@/modules/document/live-documents.ts';
import { startApiProcess } from './support/api-process.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import {
  injectStoreFailures,
  type StoreFailures,
} from './support/store-failures.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import { VersionFixture, type VersionTeam } from './support/version-fixture.ts';

const TEST_TIMEOUT_MS = 30_000;
/** API 프로세스를 새로 띄우는 시간까지 */
const PROCESS_TIMEOUT_MS = 90_000;
/** 프로세스를 강제로 끝내는 제한 시간(common/shutdown.ts) */
const SHUTDOWN_LIMIT_MS = 8_000;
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

beforeAll(async () => {
  fx = await VersionFixture.start(() => true);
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

/** 저장 시도가 count번 실패하고 그 저장이 끝날 때까지 */
async function savingFailed(
  auth: AuthApp,
  owner: VersionTeam,
  injected: StoreFailures,
  count: number,
): Promise<void> {
  await waitFor(() => injected.failed() === count);
  await waitFor(() => !loadedDocument(auth, owner)?.saveMutex.isLocked());
}

/** 첫 편집의 저장이 끝내 실패한 채 마지막 탭을 닫아, 내리기 전 저장이 다시 시도를 기다리게 한다 */
async function unloadWhileRetrying(
  owner: VersionTeam,
  auth = fx.auth,
  injected = injectStoreFailures(auth.app),
): Promise<void> {
  const { documentId } = owner.target;
  const tab = await connect(auth.baseUrl, documentId, owner.cookie);
  injected.failNext(documentId, STORE_ATTEMPTS + UNLOAD_FAILURES);
  addRequirement(tab.doc, FIRST);
  await savingFailed(auth, owner, injected, STORE_ATTEMPTS);
  tab.close();
  await waitFor(() => injected.failed() === STORE_ATTEMPTS + UNLOAD_FAILURES);
}

describe('문서를 내리기 전 저장이 다시 시도하는 사이 (W12-10)', () => {
  it.concurrent(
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

  it.concurrent(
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

  it.concurrent(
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

  it.concurrent(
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
});

describe('서버를 끌 때 저장하지 못한 문서가 있으면 (W12-10)', () => {
  async function start() {
    const owner = await fx.team();
    await fx.save(owner);
    const auth = await startAuthApp(fx.testDb.databaseUrl);
    return { owner, auth, injected: injectStoreFailures(auth.app) };
  }

  it.concurrent(
    '다시 시도 중인 저장을 마치고 꺼진다',
    async () => {
      const { owner, auth, injected } = await start();
      await unloadWhileRetrying(owner, auth, injected);
      await auth.app.close();
      expect(await savedEdits(owner)).toEqual([FIRST]);
    },
    TEST_TIMEOUT_MS,
  );

  it.concurrent(
    '모두 나간 뒤 메모리에 남은 문서도 저장하고 꺼진다',
    async () => {
      const { owner, auth, injected } = await start();
      const { documentId } = owner.target;
      const tab = await connect(auth.baseUrl, documentId, owner.cookie);
      injected.failNext(documentId, STORE_ATTEMPTS * 2);
      addRequirement(tab.doc, FIRST);
      await savingFailed(auth, owner, injected, STORE_ATTEMPTS);
      tab.close();
      await savingFailed(auth, owner, injected, STORE_ATTEMPTS * 2);
      await auth.app.close();
      expect(await savedEdits(owner)).toEqual([FIRST]);
    },
    TEST_TIMEOUT_MS,
  );

  it.concurrent(
    '끝내 저장하지 못하면 문서 id만 로그에 남기고 정해진 시간 안에 꺼진다',
    async () => {
      const { owner, auth, injected } = await start();
      const { documentId } = owner.target;
      const logged = vi.spyOn(Logger.prototype, 'error');
      const tab = await connect(auth.baseUrl, documentId, owner.cookie);
      injected.failNext(documentId, Infinity);
      addRequirement(tab.doc, FIRST);
      await savingFailed(auth, owner, injected, STORE_ATTEMPTS);
      await auth.app.close();
      tab.close();
      const messages = JSON.stringify(logged.mock.calls);
      logged.mockRestore();
      expect(messages).toContain(documentId);
      expect(messages).not.toContain(FIRST);
      expect(await savedEdits(owner)).toEqual([]);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    '실제 프로세스가 종료 신호를 받으면 저장을 기다리던 편집을 저장하고 꺼진다',
    async () => {
      const owner = await fx.team();
      await fx.save(owner);
      const api = await startApiProcess(fx.testDb.databaseUrl);
      try {
        const tab = await connect(
          api.baseUrl,
          owner.target.documentId,
          owner.cookie,
        );
        // 화면이 열려 있으면 늘 있는 연결. 서버가 끊지 않으면 종료가 끝나지 않는다
        const events = await fetch(
          `${api.baseUrl}/workspaces/${owner.ws}/events`,
          { headers: { cookie: owner.cookie } },
        );
        expect(events.status).toBe(OK);
        addRequirement(tab.doc, FIRST);
        await waitFor(() => !tab.provider.hasUnsyncedChanges);
        expect(await savedEdits(owner)).toEqual([]);
        expect(await api.stop('SIGTERM')).toBeLessThan(SHUTDOWN_LIMIT_MS);
        tab.close();
      } finally {
        api.kill();
      }
      expect(await savedEdits(owner)).toEqual([FIRST]);
    },
    PROCESS_TIMEOUT_MS,
  );
});

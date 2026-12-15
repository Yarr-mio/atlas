import {
  ensureSchemaVersion,
  insertItem,
  selectItems,
} from '@polaris/doc-model';
import { CollabSignal, CollabSignalType } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { DocumentStoreStep } from '@/modules/document/document-store-steps.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { ChangeAuthors } from '@/modules/history/change-authors.ts';
import {
  type AuthApp,
  cookieHeader,
  startAuthApp,
} from './support/auth-app.ts';
import {
  type CollabClient,
  connect,
  denialOf,
  waitFor,
} from './support/collab-client.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
// 리뷰(2026-12-17): 쿠키 이름을 글자로 다시 두지 않고 AuthCookie를 쓴다(테스트 10곳 공통)
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const STORE_TIMEOUT_MS = 20_000;

let testDb: TestDatabase;
let auth: AuthApp;
let workspaceId: string;
let memberId: string;
let memberCookie: string;
let teammateCookie: string;
let outsiderCookie: string;

function signalsOf(client: CollabClient): CollabSignal[] {
  return client.stateless.map((payload) =>
    CollabSignal.parse(JSON.parse(payload)),
  );
}

function presenceOf(client: CollabClient) {
  const signal = signalsOf(client).find(
    (item) => item.type === CollabSignalType.enum.presence_self,
  );
  return signal?.type === CollabSignalType.enum.presence_self
    ? signal.user
    : undefined;
}

async function signedInUser(): Promise<{ id: string; cookie: string }> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return { id: user.id, cookie: cookieHeader({ [AuthCookie.Session]: token }) };
}

/** 프로젝트를 만들면 생기는 기획 문서 하나 */
async function newDocument(): Promise<string> {
  const tenant = testDb.db.tenant(workspaceId);
  const project = await tenant.project.create({
    data: { workspaceId, key: `K${randomUUID().slice(0, 6)}`, name: 'P' },
  });
  const document = await tenant.document.create({
    data: { workspaceId, projectId: project.id, type: 'prd' },
  });
  return document.id;
}

function storedState(documentId: string) {
  return testDb.db
    .tenant(workspaceId)
    .documentContent.findUnique({ where: { documentId } });
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: `team-${randomUUID().slice(0, 8)}`, name: '팀' },
  });
  workspaceId = workspace.id;
  const member = await signedInUser();
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId: member.id, role: 'member' },
  });
  memberId = member.id;
  memberCookie = member.cookie;
  const teammate = await signedInUser();
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId: teammate.id, role: 'member' },
  });
  teammateCookie = teammate.cookie;
  outsiderCookie = (await signedInUser()).cookie;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('문서 연결 · 저장 (W03-01)', () => {
  it(
    '팀원이 연결해 편집하고 저장하면 다시 열 때 같은 내용이다',
    async () => {
      const documentId = await newDocument();
      const writer = await connect(auth.baseUrl, documentId, memberCookie);
      const reader = await connect(auth.baseUrl, documentId, memberCookie);
      const itemId = randomUUID();
      insertItem(writer.doc, { id: itemId, fields: { title: '요구사항' } });
      await waitFor(() => selectItems(reader.doc).length === 1);
      writer.close();
      reader.close();

      const row = await waitFor(() => storedState(documentId));
      expect(row.schemaVersion).toBe(1);
      expect(row.size).toBe(row.state.byteLength);

      const reopened = await connect(auth.baseUrl, documentId, memberCookie);
      expect(selectItems(reopened.doc)).toEqual([
        expect.objectContaining({ id: itemId, fields: { title: '요구사항' } }),
      ]);
      reopened.close();
    },
    STORE_TIMEOUT_MS,
  );

  it('연결한 사람에게 이름과 다른 사람과 겹치지 않는 이름표 색을 알려 준다 (C-13)', async () => {
    const documentId = await newDocument();
    const first = await connect(auth.baseUrl, documentId, memberCookie);
    const second = await connect(auth.baseUrl, documentId, teammateCookie);
    const mine = await waitFor(() => presenceOf(first));
    const theirs = await waitFor(() => presenceOf(second));
    expect(mine).toEqual({ id: memberId, name: '민석', color: 'green' });
    expect(theirs.color).not.toBe(mine.color);
    first.close();
    second.close();
  });

  it('팀원이 아니거나 없는 문서면 같은 이유로 거절한다 (I05)', async () => {
    const documentId = await newDocument();
    await expect(
      denialOf(auth.baseUrl, documentId, outsiderCookie),
    ).resolves.toBe('not_found');
    await expect(
      denialOf(auth.baseUrl, randomUUID(), memberCookie),
    ).resolves.toBe('not_found');
    await expect(
      denialOf(auth.baseUrl, 'not-a-uuid', memberCookie),
    ).resolves.toBe('not_found');
    await expect(denialOf(auth.baseUrl, documentId, null)).resolves.toBe(
      'unauthenticated',
    );
  });

  it(
    'Zod 검증에 실패하면 저장하지 않고 연결에 store_rejected를 보낸다 (D07)',
    async () => {
      const documentId = await newDocument();
      const client = await connect(auth.baseUrl, documentId, memberCookie);
      insertItem(client.doc, { id: randomUUID(), fields: { title: '정상' } });
      const good = await waitFor(
        () => storedState(documentId),
        STORE_TIMEOUT_MS,
      );

      const badId = randomUUID();
      client.doc.getMap<Y.Map<unknown>>('items').set(badId, new Y.Map());
      const rejected = await waitFor(() =>
        signalsOf(client).find(
          (signal) => signal.type === CollabSignalType.enum.store_rejected,
        ),
      );
      expect(rejected).toEqual({
        type: 'store_rejected',
        paths: [`items.${badId}.pos`],
      });
      const after = await storedState(documentId);
      expect(after?.updatedAt).toEqual(good.updatedAt);
      client.close();
    },
    STORE_TIMEOUT_MS * 2,
  );
});

describe('저장 트랜잭션 틀', () => {
  function validDoc(): Y.Doc {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    insertItem(doc, { id: randomUUID(), fields: {} });
    return doc;
  }

  function recorder(name: string, log: string[]): DocumentStoreStep {
    return {
      name,
      run: async (input, tx) => {
        const row = await tx.documentContent.findUnique({
          where: { documentId: input.target.documentId },
        });
        log.push(`${name}:${row ? 'saved' : 'missing'}`);
      },
    };
  }

  async function targetOf(documentId: string) {
    const { projectId } = await testDb.db
      .tenant(workspaceId)
      .document.findUniqueOrThrow({ where: { id: documentId } });
    return { workspaceId, projectId, documentId, documentType: 'prd' as const };
  }

  it('상태 저장 → 투영 → L2 순서로 한 트랜잭션에서 돈다', async () => {
    const log: string[] = [];
    const store = new DocumentStoreService(
      testDb.db,
      {
        projection: [recorder('projection', log)],
        history: [recorder('history', log)],
      },
      new ChangeAuthors(),
    );
    const target = await targetOf(await newDocument());
    await expect(store.store(target, validDoc())).resolves.toEqual({
      ok: true,
    });
    expect(log).toEqual(['projection:saved', 'history:saved']);
  });

  it('단계가 실패하면 상태 저장까지 되돌리고 다시 시도한다', async () => {
    let calls = 0;
    const flaky: DocumentStoreStep = {
      name: 'flaky',
      run: () => {
        calls += 1;
        return calls === 1
          ? Promise.reject(new Error('일시 실패'))
          : Promise.resolve();
      },
    };
    const documentId = await newDocument();
    const store = new DocumentStoreService(
      testDb.db,
      {
        projection: [flaky],
        history: [],
      },
      new ChangeAuthors(),
    );
    await store.store(await targetOf(documentId), validDoc());
    expect(calls).toBe(2);
    expect(await storedState(documentId)).not.toBeNull();
  });

  it('계속 실패하면 저장하지 않고 에러를 던진다', async () => {
    const documentId = await newDocument();
    const broken: DocumentStoreStep = {
      name: 'broken',
      run: () => Promise.reject(new Error('실패')),
    };
    const store = new DocumentStoreService(
      testDb.db,
      {
        projection: [],
        history: [broken],
      },
      new ChangeAuthors(),
    );
    const target = await targetOf(documentId);
    await expect(store.store(target, validDoc())).rejects.toThrow('실패');
    expect(await storedState(documentId)).toBeNull();
  });

  it('검증에 실패하면 단계를 부르지 않는다', async () => {
    const log: string[] = [];
    const store = new DocumentStoreService(
      testDb.db,
      {
        projection: [recorder('projection', log)],
        history: [],
      },
      new ChangeAuthors(),
    );
    const target = await targetOf(await newDocument());
    const result = await store.store(target, new Y.Doc());
    expect(result).toEqual({ ok: false, paths: ['meta.schemaVersion'] });
    expect(log).toEqual([]);
  });
});

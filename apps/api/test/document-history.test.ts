import {
  ensureSchemaVersion,
  insertItem,
  selectItem,
  updateItem,
} from '@polaris/doc-model';
import { DocumentChangeSummary } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type { DocumentStoreStep } from '@/modules/document/document-store-steps.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { ChangeAuthors } from '@/modules/history/change-authors.ts';
import { HistoryStep } from '@/modules/history/history.step.ts';
import {
  HISTORY_JUDGE,
  type HistoryJudge,
  recordsHistory,
} from '@/modules/history/records-history.ts';
import {
  type AuthApp,
  cookieHeader,
  startAuthApp,
} from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const STORE_TIMEOUT_MS = 20_000;
/** 저장 틀이 다시 시도하는 횟수(document-store.service.ts) */
const STORE_ATTEMPTS = 3;
const NOTE = '설명';

/** 개발 문서 종류가 아직 없어(W11) 이 테스트가 개발 문서로 정한 문서 */
const developmentDocs = new Set<string>();
const judgeForTest: HistoryJudge = (target) =>
  developmentDocs.has(target.documentId);

let testDb: TestDatabase;
let auth: AuthApp;
let workspaceId: string;
let member: { id: string; cookie: string };
let teammate: { id: string; cookie: string };

async function signedInMember(): Promise<{ id: string; cookie: string }> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId: user.id, role: 'member' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return { id: user.id, cookie: cookieHeader({ [AuthCookie.Session]: token }) };
}

async function newTarget(): Promise<StoreTarget> {
  const tenant = testDb.db.tenant(workspaceId);
  const project = await tenant.project.create({
    data: { workspaceId, key: `K${randomUUID().slice(0, 6)}`, name: 'P' },
  });
  const document = await tenant.document.create({
    data: { workspaceId, projectId: project.id, type: 'prd' },
  });
  return {
    workspaceId,
    projectId: project.id,
    documentId: document.id,
    documentType: 'prd',
  };
}

async function changesOf(documentId: string) {
  const rows = await testDb.db.tenant(workspaceId).documentChange.findMany({
    where: { documentId },
    include: { actors: true },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((row) => ({
    summary: DocumentChangeSummary.parse(row.summary),
    actors: row.actors.map((actor) => actor.userId).sort(),
  }));
}

function storeWith(
  authors: ChangeAuthors,
  judge: HistoryJudge,
  projection: DocumentStoreStep[] = [],
) {
  return new DocumentStoreService(
    testDb.db,
    { projection, history: [new HistoryStep(judge, new RealtimeBus())] },
    authors,
  );
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl, {
    overrides: [{ provide: HISTORY_JUDGE, useValue: judgeForTest }],
  });
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: `team-${randomUUID().slice(0, 8)}`, name: '팀' },
  });
  workspaceId = workspace.id;
  member = await signedInMember();
  teammate = await signedInMember();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('L2 변경 이력 (W03-05)', () => {
  it(
    '두 사람이 같은 개발 문서를 고치고 저장하면 요약 1행 + 작성자 2명',
    async () => {
      const { documentId } = await newTarget();
      developmentDocs.add(documentId);
      const first = await connect(auth.baseUrl, documentId, member.cookie);
      const second = await connect(auth.baseUrl, documentId, teammate.cookie);
      const itemId = randomUUID();
      insertItem(first.doc, {
        id: itemId,
        fields: { title: '로그인', code: 'FR-01' },
      });
      await waitFor(() => selectItem(second.doc, itemId));
      updateItem(second.doc, itemId, { note: NOTE });
      await waitFor(() => selectItem(first.doc, itemId)?.fields.note === NOTE);
      first.close();
      second.close();

      const [change, ...rest] = await waitFor(async () => {
        const rows = await changesOf(documentId);
        return rows.length > 0 ? rows : null;
      }, STORE_TIMEOUT_MS);
      expect(rest).toEqual([]);
      expect(change?.actors).toEqual([member.id, teammate.id].sort());
      expect(change?.summary.items).toEqual([
        {
          itemKey: itemId,
          kind: 'added',
          label: '로그인',
          code: 'FR-01',
          fields: [],
        },
      ]);
    },
    STORE_TIMEOUT_MS * 2,
  );

  it('저장이 끝내 실패하면 작성자를 되돌려 다음 저장에 남긴다', async () => {
    const target = await newTarget();
    const authors = new ChangeAuthors();
    let failures = STORE_ATTEMPTS;
    const outage: DocumentStoreStep = {
      name: 'outage',
      run: () => {
        if (failures === 0) {
          return Promise.resolve();
        }
        failures -= 1;
        return Promise.reject(new Error('DB 장애'));
      },
    };
    const store = storeWith(authors, () => true, [outage]);
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    const itemId = randomUUID();
    insertItem(doc, { id: itemId, fields: { title: 'A' } });

    authors.add(target.documentId, member.id);
    await expect(store.store(target, doc)).rejects.toThrow('DB 장애');
    expect(await changesOf(target.documentId)).toEqual([]);

    authors.add(target.documentId, teammate.id);
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    updateItem(doc, itemId, { title: 'B' });
    await store.store(target, doc);

    const [first, second] = await changesOf(target.documentId);
    expect(first?.actors).toEqual([member.id, teammate.id].sort());
    expect(second?.actors).toEqual([]);
    expect(second?.summary.items).toEqual([
      {
        itemKey: itemId,
        kind: 'updated',
        label: 'B',
        code: null,
        fields: ['title'],
      },
    ]);
  });

  it('기획 문서는 변경 이력 행이 생기지 않는다', async () => {
    const target = await newTarget();
    const authors = new ChangeAuthors();
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    insertItem(doc, { id: randomUUID(), fields: { title: 'A' } });
    authors.add(target.documentId, member.id);
    await expect(
      storeWith(authors, recordsHistory).store(target, doc),
    ).resolves.toEqual({ ok: true });
    expect(await changesOf(target.documentId)).toEqual([]);
  });
});

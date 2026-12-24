import {
  addApiEndpoint,
  addPrdRow,
  ensureSchemaVersion,
  markdownTextOf,
  setPrdCell,
  updateApiEndpoint,
} from '@polaris/doc-model';
import type { DocumentChangeSummary, PlanningKind } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { waitFor } from './support/collab-client.ts';
import { newDoc } from './support/dev-doc-body.ts';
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

const STORE_TIMEOUT_MS = 20_000;
const TEST_TIMEOUT_MS = 60_000;
const NUL = '\0';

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

const labelsOf = async (documentId: string) =>
  (await tenant().anchor.findMany({ where: { documentId } })).map(
    ({ label }) => label,
  );

async function planningTarget(
  documentType: PlanningKind,
): Promise<StoreTarget> {
  const { workspaceId } = f;
  const project = await tenant().project.create({
    data: { workspaceId, key: `K${randomUUID().slice(0, 6)}`, name: 'P' },
  });
  const { id } = await tenant().document.create({
    data: { workspaceId, projectId: project.id, type: documentType },
  });
  return { workspaceId, projectId: project.id, documentId: id, documentType };
}

/** Postgres는 NUL을 받지 않는다. 어느 길로 들어왔든 그 문서의 저장이 막히면 안 된다 */
describe('NUL 글자가 든 문서의 저장', () => {
  it(
    '고정 문서: 협업 연결로 들어와도 저장되고, 그 뒤의 편집도 저장된다',
    async () => {
      const key = await freshProject(f, 'N');
      const { client, documentId } = await openFixedDoc(f, key, 'api_spec');
      const id = idOf(
        addApiEndpoint(client.doc, {
          method: 'get',
          path: `/a${NUL}`,
          description: `앞${NUL}뒤`,
        }),
      );
      await waitFor(
        async () => (await labelsOf(documentId)).includes('GET /a'),
        STORE_TIMEOUT_MS,
      );
      const render = await tenant().documentRender.findUniqueOrThrow({
        where: { documentId },
      });
      expect(render.content).toContain('앞뒤');

      updateApiEndpoint(client.doc, id, { path: '/later' });
      await waitFor(
        async () => (await labelsOf(documentId)).includes('GET /later'),
        STORE_TIMEOUT_MS,
      );
      client.close();
    },
    TEST_TIMEOUT_MS,
  );

  it('기획 문서: 제목이 NUL뿐이어도 저장되고 anchor가 생긴다', async () => {
    const target = await planningTarget('prd');
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    const rows = [`로그인${NUL} 화면`, NUL].map((title) => {
      const rowId = randomUUID();
      addPrdRow(doc, 'functional', undefined, () => rowId);
      setPrdCell(doc, { rowId, column: 'title' }, title);
      return rowId;
    });
    const store = auth.app.get(DocumentStoreService);
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    const anchors = await tenant().anchor.findMany({
      where: { documentId: target.documentId },
    });
    expect(anchors.map(({ itemKey }) => itemKey).sort()).toEqual(rows.sort());
    expect(JSON.stringify(anchors)).toContain('로그인 화면');
  });

  it(
    'Markdown 개발 문서: 저장되고, NUL이 있던 절이 다음 저장의 이력에 다시 나오지 않는다',
    async () => {
      const key = await freshProject(f, 'M');
      const head = await newDoc(f, key, 'NUL 문서');
      const documentId = head.documents.human!;
      const { workspaceId } = f;
      const { projectId } = await tenant().document.findUniqueOrThrow({
        where: { id: documentId },
        select: { projectId: true },
      });
      const store = auth.app.get(DocumentStoreService);
      const doc = new Y.Doc();
      ensureSchemaVersion(doc);
      const text = markdownTextOf(doc);
      const target = {
        workspaceId,
        projectId,
        documentId,
        documentType: 'dev_doc',
      } as StoreTarget;
      text.insert(0, `## 하나\n앞${NUL}뒤\n`);
      store.noteAuthor(documentId, f.member.id);
      await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
      text.insert(text.length, '\n## 둘\n끝');
      store.noteAuthor(documentId, f.member.id);
      await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
      const last = await tenant().documentChange.findFirstOrThrow({
        where: { documentId },
        orderBy: { createdAt: 'desc' },
      });
      const { sections } = last.summary as unknown as DocumentChangeSummary;
      expect(JSON.stringify(sections)).toContain('둘');
      expect(JSON.stringify(sections)).not.toContain('하나');
    },
    TEST_TIMEOUT_MS,
  );
});

import {
  addIaLink,
  addIaNode,
  deleteIaNode,
  ensureSchemaVersion,
  insertItem,
  selectIaNodes,
} from '@polaris/doc-model';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const SERVER = 'server';
const PROJECT_NAME = '알림톡';

let testDb: TestDatabase;
let auth: AuthApp;
let store: DocumentStoreService;
let workspaceId: string;

/** 서버가 처음 불러올 때 채운 IA Y.Doc */
async function newIaDocument(): Promise<{ target: StoreTarget; doc: Y.Doc }> {
  const tenant = testDb.db.tenant(workspaceId);
  const project = await tenant.project.create({
    data: {
      workspaceId,
      key: `K${randomUUID().slice(0, 6)}`,
      name: PROJECT_NAME,
    },
  });
  const document = await tenant.document.create({
    data: { workspaceId, projectId: project.id, type: 'ia' },
  });
  const target: StoreTarget = {
    workspaceId,
    projectId: project.id,
    documentId: document.id,
    documentType: 'ia',
  };
  const doc = new Y.Doc();
  ensureSchemaVersion(doc, SERVER);
  await auth.app.get(DocumentSeedService).seed(target, doc, SERVER);
  return { target, doc };
}

function anchorsOf(target: StoreTarget) {
  return testDb.db.tenant(workspaceId).anchor.findMany({
    where: { documentId: target.documentId },
    select: {
      itemKey: true,
      kind: true,
      label: true,
      code: true,
      deleted: true,
    },
  });
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  store = auth.app.get(DocumentStoreService);
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: `team-${randomUUID().slice(0, 8)}`, name: '팀' },
  });
  workspaceId = workspace.id;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('IA 저장 (W05-01)', () => {
  it('처음 불러오면 프로젝트 이름의 최상위 항목 하나가 생긴다(IA-1)', async () => {
    const { doc } = await newIaDocument();
    expect(selectIaNodes(doc)).toEqual([
      expect.objectContaining({ title: PROJECT_NAME, kind: 'service' }),
    ]);
  });

  it('노드만 anchor로 투영하고 이동 연결은 투영하지 않는다', async () => {
    const { target, doc } = await newIaDocument();
    const root = selectIaNodes(doc)[0]!.id;
    const home = addIaNode(doc, { parent: root, title: '홈' })!;
    const my = addIaNode(doc, { parent: root, title: '마이' })!;
    addIaLink(doc, { from: home, to: my, title: '저장' });
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });

    const projected = await anchorsOf(target);
    expect(projected).toHaveLength(3);
    expect(projected).toEqual(
      expect.arrayContaining([
        {
          itemKey: my,
          kind: 'ia_node',
          label: '마이',
          code: null,
          deleted: false,
        },
        {
          itemKey: root,
          kind: 'ia_node',
          label: PROJECT_NAME,
          code: null,
          deleted: false,
        },
        {
          itemKey: home,
          kind: 'ia_node',
          label: '홈',
          code: null,
          deleted: false,
        },
      ]),
    );
    const links = await testDb.db
      .tenant(workspaceId)
      .link.count({ where: { source: { documentId: target.documentId } } });
    expect(links).toBe(0);

    deleteIaNode(doc, home);
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    const anchors = await anchorsOf(target);
    expect(anchors.find((a) => a.itemKey === home)?.deleted).toBe(true);
  });

  it('IA 항목 모양이 아니면 저장하지 않는다(S-6)', async () => {
    const { target, doc } = await newIaDocument();
    insertItem(doc, { id: randomUUID(), fields: { title: '아무 항목' } });
    const result = await store.store(target, doc);
    expect(result.ok).toBe(false);
    expect(await anchorsOf(target)).toEqual([]);
  });
});

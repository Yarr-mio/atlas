import {
  addScreenNode,
  deleteScreenNodes,
  ensureSchemaVersion,
  insertItem,
  selectScreenNodes,
  updateScreenNode,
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
const PHONE = { x: 0, y: 0, width: 390, height: 844 };
const BOX = { x: 24, y: 612, width: 292, height: 44 };

let testDb: TestDatabase;
let auth: AuthApp;
let store: DocumentStoreService;
let workspaceId: string;

async function newScreensDocument(): Promise<{
  target: StoreTarget;
  doc: Y.Doc;
}> {
  const tenant = testDb.db.tenant(workspaceId);
  const project = await tenant.project.create({
    data: { workspaceId, key: `K${randomUUID().slice(0, 6)}`, name: 'P' },
  });
  const document = await tenant.document.create({
    data: { workspaceId, projectId: project.id, type: 'screens' },
  });
  const target: StoreTarget = {
    workspaceId,
    projectId: project.id,
    documentId: document.id,
    documentType: 'screens',
  };
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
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
    orderBy: { label: 'asc' },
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

describe('화면 설계 저장 (W06-01)', () => {
  it('빈 문서는 레이어가 없고(CV-E), 최상위 프레임 · 이름 붙인 요소만 anchor로 투영한다', async () => {
    const { target, doc } = await newScreensDocument();
    expect(selectScreenNodes(doc)).toEqual([]);

    const frame = addScreenNode(doc, {
      type: 'frame',
      parent: null,
      rect: PHONE,
      name: '공고 상세',
    })!;
    updateScreenNode(doc, frame, {
      screenId: 'SCR-012',
      screenPath: '/jobs/:id',
    });
    const button = addScreenNode(doc, {
      type: 'rectangle',
      parent: frame,
      rect: BOX,
      name: '공고 저장 버튼',
    })!;
    addScreenNode(doc, { type: 'text', parent: button, rect: BOX });
    addScreenNode(doc, {
      type: 'text',
      parent: frame,
      rect: BOX,
      text: '라벨',
    });
    addScreenNode(doc, { type: 'frame', parent: frame, rect: BOX, name: '' });
    addScreenNode(doc, { type: 'rectangle', parent: null, rect: BOX });
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });

    expect(await anchorsOf(target)).toEqual([
      {
        itemKey: frame,
        kind: 'screen',
        label: '공고 상세',
        code: 'SCR-012',
        deleted: false,
      },
      {
        itemKey: button,
        kind: 'screen_element',
        label: '공고 저장 버튼',
        code: null,
        deleted: false,
      },
    ]);

    deleteScreenNodes(doc, [frame]);
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    const anchors = await anchorsOf(target);
    expect(anchors).toHaveLength(2);
    expect(anchors.every((anchor) => anchor.deleted)).toBe(true);
  });

  it('화면 설계 노드 모양이 아니면 저장하지 않는다(S-6)', async () => {
    const { target, doc } = await newScreensDocument();
    insertItem(doc, { id: randomUUID(), fields: { title: '아무 항목' } });
    const result = await store.store(target, doc);
    expect(result.ok).toBe(false);
    expect(await anchorsOf(target)).toEqual([]);
  });
});

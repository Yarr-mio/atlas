import {
  addFlowEdge,
  addFlowStep,
  deleteFlowItems,
  ensureSchemaVersion,
  insertItem,
  selectFlowCanvas,
  selectFlows,
  setFlowLabel,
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

let testDb: TestDatabase;
let auth: AuthApp;
let store: DocumentStoreService;
let workspaceId: string;

async function newFlowDocument(): Promise<{
  target: StoreTarget;
  doc: Y.Doc;
}> {
  const tenant = testDb.db.tenant(workspaceId);
  const project = await tenant.project.create({
    data: { workspaceId, key: `K${randomUUID().slice(0, 6)}`, name: 'P' },
  });
  const document = await tenant.document.create({
    data: { workspaceId, projectId: project.id, type: 'flow' },
  });
  const target: StoreTarget = {
    workspaceId,
    projectId: project.id,
    documentId: document.id,
    documentType: 'flow',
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

describe('사용자 흐름 저장 (W05-02)', () => {
  it('빈 문서 틀은 "흐름 1"과 시작 단계이고, 단계만 anchor로 투영한다', async () => {
    const { target, doc } = await newFlowDocument();
    const [flow] = selectFlows(doc);
    expect(flow).toMatchObject({ letter: 'A', title: '흐름 1' });
    const [start] = selectFlowCanvas(doc, flow!.id).steps;
    const action = addFlowStep(doc, {
      flowId: flow!.id,
      stepType: 'action',
      at: { x: 0, y: 120 },
    })!;
    setFlowLabel(doc, action, '공고 목록');
    addFlowEdge(doc, start!.id, action);
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });

    const projected = await anchorsOf(target);
    expect(projected).toHaveLength(2);
    expect(projected).toEqual(
      expect.arrayContaining([
        {
          itemKey: action,
          kind: 'flow_step',
          label: '공고 목록',
          code: null,
          deleted: false,
        },
        {
          itemKey: start!.id,
          kind: 'flow_step',
          label: '시작',
          code: null,
          deleted: false,
        },
      ]),
    );

    deleteFlowItems(doc, [action]);
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    const anchors = await anchorsOf(target);
    expect(anchors.find((a) => a.itemKey === action)?.deleted).toBe(true);
    expect(anchors).toHaveLength(2);
  });

  it('흐름 항목 모양이 아니면 저장하지 않는다(S-6)', async () => {
    const { target, doc } = await newFlowDocument();
    insertItem(doc, { id: randomUUID(), fields: { title: '아무 항목' } });
    const result = await store.store(target, doc);
    expect(result.ok).toBe(false);
    expect(await anchorsOf(target)).toEqual([]);
  });
});

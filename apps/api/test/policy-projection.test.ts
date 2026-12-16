import {
  addPolicyRow,
  addPolicyTable,
  deletePolicyRows,
  ensureSchemaVersion,
  insertItem,
  selectPolicyTable,
  setPolicyCell,
} from '@polaris/doc-model';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let testDb: TestDatabase;
let auth: AuthApp;
let store: DocumentStoreService;
let workspaceId: string;

async function newPolicyDocument(): Promise<{
  target: StoreTarget;
  doc: Y.Doc;
}> {
  const tenant = testDb.db.tenant(workspaceId);
  const project = await tenant.project.create({
    data: { workspaceId, key: `K${randomUUID().slice(0, 6)}`, name: 'P' },
  });
  const document = await tenant.document.create({
    data: { workspaceId, projectId: project.id, type: 'policy' },
  });
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return {
    target: {
      workspaceId,
      projectId: project.id,
      documentId: document.id,
      documentType: 'policy',
    },
    doc,
  };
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

describe('정책 정의표 저장 (W04-04)', () => {
  it('정책 행만 anchor로 투영하고 이름 · 코드는 정책명 · 정책 코드 칸이다', async () => {
    const { target, doc } = await newPolicyDocument();
    const { tableId, rowId } = addPolicyTable(doc, {
      title: '회원',
      at: { x: 0, y: 0 },
    });
    const second = addPolicyRow(doc, tableId)!;
    const [code, name] = selectPolicyTable(doc, tableId)!.columns;
    setPolicyCell(doc, { rowId: rowId!, columnId: code!.id }, 'REQ-01');
    setPolicyCell(doc, { rowId: rowId!, columnId: name!.id }, '가입 조건');
    setPolicyCell(doc, { rowId: second, columnId: name!.id }, '탈퇴 조건');
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });

    expect(await anchorsOf(target)).toEqual([
      {
        itemKey: rowId,
        kind: 'policy_row',
        label: '가입 조건',
        code: 'REQ-01',
        deleted: false,
      },
      {
        itemKey: second,
        kind: 'policy_row',
        label: '탈퇴 조건',
        code: null,
        deleted: false,
      },
    ]);

    deletePolicyRows(doc, [second]);
    await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    const anchors = await anchorsOf(target);
    expect(anchors.find((a) => a.itemKey === second)?.deleted).toBe(true);
  });

  it('정책 항목 모양이 아니면 저장하지 않는다(S-6)', async () => {
    const { target, doc } = await newPolicyDocument();
    insertItem(doc, { id: randomUUID(), fields: { title: '아무 항목' } });
    const result = await store.store(target, doc);
    expect(result.ok).toBe(false);
    expect(await anchorsOf(target)).toEqual([]);
  });
});

import {
  addLink,
  addScreenNode,
  addPrdRow,
  deleteItem,
  ensureSchemaVersion,
  insertItem,
  moveItem,
  removeLink,
  setPrdCell,
  updateItem,
} from '@polaris/doc-model';
import type { PlanningKind, SseEvent } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { linkStatus } from '@/modules/projection/link-status.ts';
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
let otherWorkspaceId: string;

/** 문서 하나와 그 Y.Doc. save로 저장 트랜잭션(검증 → 상태 저장 → 투영)을 돈다 */
interface Draft {
  target: StoreTarget;
  doc: Y.Doc;
  save(): Promise<void>;
}

async function newWorkspace(): Promise<string> {
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: `team-${randomUUID().slice(0, 8)}`, name: '팀' },
  });
  return workspace.id;
}

async function newDraft(
  ws = workspaceId,
  documentType: PlanningKind = 'prd',
): Promise<Draft> {
  const tenant = testDb.db.tenant(ws);
  const project = await tenant.project.create({
    data: { workspaceId: ws, key: `K${randomUUID().slice(0, 6)}`, name: 'P' },
  });
  const document = await tenant.document.create({
    data: { workspaceId: ws, projectId: project.id, type: documentType },
  });
  const target: StoreTarget = {
    workspaceId: ws,
    projectId: project.id,
    documentId: document.id,
    documentType,
  };
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return {
    target,
    doc,
    async save() {
      await expect(store.store(target, doc)).resolves.toEqual({ ok: true });
    },
  };
}

function anchorOf(draft: Draft, itemKey: string) {
  return testDb.db.tenant(draft.target.workspaceId).anchor.findUniqueOrThrow({
    where: {
      documentId_itemKey: { documentId: draft.target.documentId, itemKey },
    },
  });
}

async function linkOf(draft: Draft, linkKey: string) {
  return testDb.db.tenant(draft.target.workspaceId).link.findFirst({
    where: { linkKey },
    include: { target: true },
  });
}

async function statusOf(draft: Draft, linkKey: string) {
  const link = await linkOf(draft, linkKey);
  if (!link) {
    throw new Error(`링크 ${linkKey} 없음`);
  }
  return linkStatus(link, link.target);
}

const FRAME_RECT = { x: 0, y: 0, width: 390, height: 844 };

/** 화면 설계 문서의 최상위 프레임(anchor 대상) */
function screenFrame(doc: Y.Doc, name: string): string {
  const id = addScreenNode(doc, {
    type: 'frame',
    parent: null,
    rect: FRAME_RECT,
    name,
  });
  if (id === null) {
    throw new Error('프레임을 만들지 못했다');
  }
  return id;
}

/** 출발 문서(항목 하나)와 대상 문서(최상위 프레임 하나) */
async function linkedPair() {
  const target = await newDraft(workspaceId, 'screens');
  const targetItem = screenFrame(target.doc, '로그인 화면');
  await target.save();

  const source = await newDraft();
  const sourceItem = randomUUID();
  insertItem(source.doc, { id: sourceItem, fields: { title: 'FR' } });
  const linkKey = randomUUID();
  addLink(source.doc, {
    id: linkKey,
    source: sourceItem,
    targetDocument: target.target.documentId,
    targetItem,
    kind: 'trace',
  });
  await source.save();
  return { source, target, targetItem, linkKey };
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  store = auth.app.get(DocumentStoreService);
  workspaceId = await newWorkspace();
  otherWorkspaceId = await newWorkspace();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('anchor 투영 (S-3)', () => {
  it('항목을 더하면 anchor, 지우면 deleted, 내용이 바뀌면 content_hash가 바뀐다', async () => {
    const draft = await newDraft();
    const itemKey = randomUUID();
    insertItem(draft.doc, {
      id: itemKey,
      fields: { title: '로그인', code: 'FR-01' },
    });
    await draft.save();
    const added = await anchorOf(draft, itemKey);
    expect(added).toMatchObject({
      kind: 'requirement',
      label: '로그인',
      code: 'FR-01',
      deleted: false,
    });
    expect(added.contentHash).toMatch(/^[0-9a-f]{64}$/);

    const other = randomUUID();
    insertItem(draft.doc, { id: other, fields: {} });
    moveItem(draft.doc, itemKey, { after: other });
    await draft.save();
    expect((await anchorOf(draft, itemKey)).contentHash).toBe(
      added.contentHash,
    );

    updateItem(draft.doc, itemKey, { title: '소셜 로그인' });
    await draft.save();
    const changed = await anchorOf(draft, itemKey);
    expect(changed.label).toBe('소셜 로그인');
    expect(changed.contentHash).not.toBe(added.contentHash);
    expect(changed.id).toBe(added.id);

    deleteItem(draft.doc, itemKey);
    await draft.save();
    expect((await anchorOf(draft, itemKey)).deleted).toBe(true);
  });
});

describe('PRD 표 투영 (W04-05)', () => {
  it('FR 행만 requirement anchor가 되고 코드 · 이름은 ID · 기능 칸이다', async () => {
    const draft = await newDraft();
    const fr = addPrdRow(draft.doc, 'functional');
    setPrdCell(draft.doc, { rowId: fr, column: 'title' }, '공고 저장');
    const user = addPrdRow(draft.doc, 'users');
    await draft.save();
    expect(await anchorOf(draft, fr)).toMatchObject({
      kind: 'requirement',
      label: '공고 저장',
      code: 'FR-01',
      deleted: false,
    });
    await expect(anchorOf(draft, user)).rejects.toThrow();
  });
});

describe('link 투영 · 재검토 판정 (S-2 · S-3)', () => {
  it('링크를 더하면 대상 anchor로 투영되고, 대상 내용이 바뀌면 재검토 필요, 확인값을 적으면 다시 저장해도 ok', async () => {
    const { source, target, targetItem, linkKey } = await linkedPair();
    const targetAnchor = await anchorOf(target, targetItem);
    expect(await linkOf(source, linkKey)).toMatchObject({
      targetAnchorId: targetAnchor.id,
      targetLabel: '로그인 화면',
      kind: 'trace',
      origin: 'document',
      acknowledgedHash: targetAnchor.contentHash,
    });
    expect(await statusOf(source, linkKey)).toBe('ok');

    updateItem(target.doc, targetItem, { note: '버튼 추가' });
    await target.save();
    expect(await statusOf(source, linkKey)).toBe('needs_review');

    const { contentHash } = await anchorOf(target, targetItem);
    const link = await linkOf(source, linkKey);
    await testDb.db.tenant(workspaceId).link.update({
      where: { id: link!.id },
      data: { acknowledgedHash: contentHash },
    });
    await source.save();
    expect(await statusOf(source, linkKey)).toBe('ok');

    deleteItem(target.doc, targetItem);
    await target.save();
    expect(await statusOf(source, linkKey)).toBe('broken');
  });

  it('링크를 지우면 투영에서도 사라진다', async () => {
    const { source, linkKey } = await linkedPair();
    expect(removeLink(source.doc, linkKey)).toBe(true);
    await source.save();
    expect(await linkOf(source, linkKey)).toBeNull();
  });

  it('대상 문서가 실제로 지워지면 대상만 비우고 이름 사본을 남긴다 (E-7)', async () => {
    const { source, target, linkKey } = await linkedPair();
    await testDb.db
      .tenant(workspaceId)
      .document.delete({ where: { id: target.target.documentId } });
    expect(await linkOf(source, linkKey)).toMatchObject({
      workspaceId,
      targetAnchorId: null,
      targetLabel: '로그인 화면',
    });
    expect(await statusOf(source, linkKey)).toBe('broken');
  });

  it('다른 팀 anchor로는 링크를 만들 수 없다 (ADR-009)', async () => {
    const foreign = await newDraft(otherWorkspaceId, 'screens');
    const foreignItem = screenFrame(foreign.doc, '남의 화면');
    await foreign.save();
    const foreignAnchor = await anchorOf(foreign, foreignItem);

    const source = await newDraft();
    const sourceItem = randomUUID();
    insertItem(source.doc, { id: sourceItem, fields: {} });
    const linkKey = randomUUID();
    addLink(source.doc, {
      id: linkKey,
      source: sourceItem,
      targetDocument: foreign.target.documentId,
      targetItem: foreignItem,
      kind: 'trace',
    });
    await source.save();
    expect(await linkOf(source, linkKey)).toMatchObject({
      targetAnchorId: null,
      targetLabel: '',
    });

    const sourceAnchor = await anchorOf(source, sourceItem);
    await expect(
      testDb.prisma.link.create({
        data: {
          workspaceId,
          sourceAnchorId: sourceAnchor.id,
          targetAnchorId: foreignAnchor.id,
          kind: 'trace',
          origin: 'document',
          linkKey: randomUUID(),
        },
      }),
    ).rejects.toThrow();
  });
});

describe('SSE projection 이벤트', () => {
  it('투영이 커밋된 뒤 프로젝트 · 문서와 함께 발행한다', async () => {
    const draft = await newDraft();
    const itemKey = randomUUID();
    insertItem(draft.doc, { id: itemKey, fields: {} });
    const seen: { event: SseEvent; committed: boolean }[] = [];
    const pending: Promise<void>[] = [];
    const unsubscribe = auth.app
      .get(RealtimeBus)
      .subscribe(workspaceId, (event) => {
        pending.push(
          testDb.db
            .tenant(workspaceId)
            .anchor.count({ where: { documentId: draft.target.documentId } })
            .then((count) => {
              seen.push({ event, committed: count === 1 });
            }),
        );
      });
    await draft.save();
    unsubscribe();
    await Promise.all(pending);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.committed).toBe(true);
    expect(seen[0]?.event).toMatchObject({
      entity: 'projection',
      op: 'updated',
      id: draft.target.documentId,
      projectId: draft.target.projectId,
      docId: draft.target.documentId,
    });
  });
});

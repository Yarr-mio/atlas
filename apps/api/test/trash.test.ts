import { randomUUID } from 'node:crypto';
import type { SseEvent } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { WorkspaceRole } from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import {
  purgeDocumentTree,
  restoreDocumentTree,
  trashDocumentTree,
} from '@/modules/document/document-tree.ts';
import type { TrashTarget } from '@/modules/trash/trash-target.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';
import { TrashService } from '@/modules/trash/trash.service.ts';
import {
  type AuthApp,
  cookieHeader,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const SESSION = 'polaris_session';
const DAY_MS = 86_400_000;
const KEY = 'TRASH';
const KIND = 'dev_document';

/**
 * 테스트 전용 대상: 개발 문서(W11)가 아직 없어 기획 문서 행을 개발 문서처럼 쓴다.
 * W11의 실제 대상도 같은 document-tree 함수로 구현한다
 */
const testTarget: TrashTarget = {
  kind: KIND,
  trashAction: 'document.trash',
  restoreAction: 'document.restore',
  moveToTrash: trashDocumentTree,
  restore: restoreDocumentTree,
  purge: purgeDocumentTree,
};

let testDb: TestDatabase;
let auth: AuthApp;
let ws: string;
let workspaceId: string;
let projectId: string;
let adminCookie: string;
let memberCookie: string;
const events: SseEvent[] = [];

async function signedInUser(name: string): Promise<{ id: string; cookie: string }> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return { id: user.id, cookie: cookieHeader({ [SESSION]: token }) };
}

async function join(userId: string, role: WorkspaceRole): Promise<void> {
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId, role },
  });
}

function call(
  path: string,
  cookie: string,
  init: { method?: string; body?: unknown } = {},
): Promise<Response> {
  return fetch(`${auth.baseUrl}/workspaces/${ws}/projects/${KEY}/trash${path}`, {
    method: init.method ?? 'GET',
    headers: { cookie, 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

async function createDocument(
  title: string,
  parentId: string | null = null,
): Promise<string> {
  const row = await testDb.db.tenant(workspaceId).document.create({
    data: { workspaceId, projectId, type: 'prd', title, parentId },
  });
  return row.id;
}

async function move(targetId: string, cookie = memberCookie) {
  return call('', cookie, {
    method: 'POST',
    body: { kind: KIND, targetId },
  });
}

async function listed(cookie = memberCookie) {
  const res = await call('', cookie);
  return (await res.json()) as {
    items: { id: string; targetId: string; label: string; deletedByName: string }[];
    canPurge: boolean;
  };
}

async function itemOf(targetId: string): Promise<string> {
  const list = await listed();
  const item = list.items.find((entry) => entry.targetId === targetId);
  if (!item) {
    throw new Error(`휴지통에 ${targetId} 없음`);
  }
  return item.id;
}

function documentRow(id: string) {
  return testDb.db.tenant(workspaceId).document.findFirst({ where: { id } });
}

function auditActions(targetId: string): Promise<string[]> {
  return testDb.db
    .tenant(workspaceId)
    .auditLog.findMany({
      where: { targetId },
      orderBy: { createdAt: 'asc' },
    })
    .then((rows) => rows.map((row) => row.action));
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  auth.app.get(TrashTargets).register(testTarget);
  ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: 'Polaris 팀' },
  });
  workspaceId = workspace.id;
  const project = await testDb.db.tenant(workspaceId).project.create({
    data: { workspaceId, key: KEY, name: '휴지통' },
  });
  projectId = project.id;
  const admin = await signedInUser('관리자');
  await join(admin.id, 'admin');
  adminCookie = admin.cookie;
  const member = await signedInUser('민석');
  await join(member.id, 'member');
  memberCookie = member.cookie;
  auth.app.get(RealtimeBus).subscribe(workspaceId, (event) => {
    events.push(event);
  });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('휴지통 이동 · 복원 (S-12)', () => {
  it('옮기면 대상이 지워진 상태로 휴지통에 보이고, 복원하면 원래대로 돌아온다', async () => {
    const id = await createDocument('오래된 메모');

    const moved = await move(id);
    expect(moved.status).toBe(201);
    expect(await moved.json()).toMatchObject({
      kind: KIND,
      targetId: id,
      label: '오래된 메모',
      deletedByName: '민석',
    });
    expect((await documentRow(id))?.deletedAt).not.toBeNull();
    const list = await listed();
    expect(list.items.map((item) => item.targetId)).toContain(id);
    expect(list.canPurge).toBe(false);

    const itemId = await itemOf(id);
    const restored = await call(`/${itemId}/restore`, memberCookie, {
      method: 'POST',
    });
    expect(restored.status).toBe(204);
    expect((await documentRow(id))?.deletedAt).toBeNull();
    expect((await listed()).items.map((item) => item.targetId)).not.toContain(id);
    expect(await auditActions(id)).toEqual(['trash.move', 'trash.restore']);
    expect(events).toContainEqual(
      expect.objectContaining({ entity: 'trash', op: 'created', id: itemId }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({ entity: 'trash', op: 'deleted', id: itemId }),
    );
  });

  it('이미 지운 대상을 다시 옮기면 404', async () => {
    const id = await createDocument('두 번');
    await move(id);
    expect((await move(id)).status).toBe(404);
  });

  it('등록되지 않은 종류는 404 trash.kind_unsupported', async () => {
    const res = await call('', memberCookie, {
      method: 'POST',
      body: { kind: 'issue', targetId: randomUUID() },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ code: 'trash.kind_unsupported' });
  });
});

describe('영구 삭제 (H05 · B-7)', () => {
  it('member는 403, admin이 지우면 행이 없어지고 감사 로그가 남는다', async () => {
    const id = await createDocument('지울 문서');
    await move(id);
    const itemId = await itemOf(id);

    const denied = await call(`/${itemId}`, memberCookie, { method: 'DELETE' });
    expect(denied.status).toBe(403);
    expect(await documentRow(id)).not.toBeNull();

    expect((await listed(adminCookie)).canPurge).toBe(true);
    const purged = await call(`/${itemId}`, adminCookie, { method: 'DELETE' });
    expect(purged.status).toBe(204);
    expect(await documentRow(id)).toBeNull();
    expect((await listed()).items.map((item) => item.id)).not.toContain(itemId);
    expect(await auditActions(id)).toEqual(['trash.move', 'trash.purge']);
  });

  it('지운 문서를 가리키던 링크는 대상이 NULL(끊김)이 되고 이름은 남는다', async () => {
    const tenant = testDb.db.tenant(workspaceId);
    const source = await createDocument('출발 문서');
    const target = await createDocument('대상 문서');
    const anchor = (documentId: string, label: string) =>
      tenant.anchor.create({
        data: {
          workspaceId,
          documentId,
          itemKey: randomUUID(),
          kind: 'requirement',
          label,
          contentHash: 'hash',
        },
      });
    const from = await anchor(source, 'FR-01');
    const to = await anchor(target, 'FR-02');
    const link = await tenant.link.create({
      data: {
        workspaceId,
        sourceAnchorId: from.id,
        targetAnchorId: to.id,
        targetLabel: 'FR-02',
        kind: 'trace',
        origin: 'document',
        linkKey: randomUUID(),
      },
    });

    await move(target);
    await call(`/${await itemOf(target)}`, adminCookie, { method: 'DELETE' });

    const after = await tenant.link.findFirst({ where: { id: link.id } });
    expect(after).toMatchObject({ targetAnchorId: null, targetLabel: 'FR-02' });
  });
});

describe('parent_id 트리', () => {
  it('부모를 옮기면 하위가 함께 지워지고, 복원하면 함께 돌아온다', async () => {
    const parent = await createDocument('부모');
    const child = await createDocument('자식', parent);
    const grandchild = await createDocument('손자', child);

    await move(parent);
    expect((await documentRow(grandchild))?.deletedAt).not.toBeNull();
    expect((await listed()).items.map((item) => item.targetId)).not.toContain(
      child,
    );

    await call(`/${await itemOf(parent)}/restore`, memberCookie, {
      method: 'POST',
    });
    expect((await documentRow(child))?.deletedAt).toBeNull();
    expect((await documentRow(grandchild))?.deletedAt).toBeNull();
  });

  it('먼저 따로 지운 하위는 부모를 복원해도 휴지통에 남고, 부모가 휴지통에 있을 때 복원하면 맨 위로 간다', async () => {
    const parent = await createDocument('부모2');
    const child = await createDocument('자식2', parent);
    await move(child);
    await move(parent);

    await call(`/${await itemOf(parent)}/restore`, memberCookie, {
      method: 'POST',
    });
    expect((await documentRow(child))?.deletedAt).not.toBeNull();

    await move(parent);
    await call(`/${await itemOf(child)}/restore`, memberCookie, {
      method: 'POST',
    });
    expect(await documentRow(child)).toMatchObject({
      deletedAt: null,
      parentId: null,
    });
  });

  it('부모를 영구 삭제하면 따로 지운 하위와 그 휴지통 항목도 함께 지운다', async () => {
    const parent = await createDocument('부모3');
    const child = await createDocument('자식3', parent);
    await move(child);
    await move(parent);

    await call(`/${await itemOf(parent)}`, adminCookie, { method: 'DELETE' });
    expect(await documentRow(child)).toBeNull();
    expect((await listed()).items.map((item) => item.targetId)).not.toContain(
      child,
    );
  });
});

describe('30일 정리', () => {
  it('31일 지난 항목만 지우고 감사 로그는 시스템(actor 없음)으로 남긴다', async () => {
    const old = await createDocument('31일 전');
    const recent = await createDocument('29일 전');
    await move(old);
    await move(recent);
    const now = new Date();
    const tenant = testDb.db.tenant(workspaceId);
    await tenant.trashItem.updateMany({
      where: { targetId: old },
      data: { deletedAt: new Date(now.getTime() - 31 * DAY_MS) },
    });
    await tenant.trashItem.updateMany({
      where: { targetId: recent },
      data: { deletedAt: new Date(now.getTime() - 29 * DAY_MS) },
    });

    const purged = await auth.app.get(TrashService).purgeExpired(now);

    expect(purged).toBe(1);
    expect(await documentRow(old)).toBeNull();
    expect(await documentRow(recent)).not.toBeNull();
    const expire = await tenant.auditLog.findFirst({
      where: { targetId: old, action: 'trash.expire' },
    });
    expect(expire?.actorUserId).toBeNull();
  });
});

import {
  InboxKind,
  type InboxList,
  InboxTargetType,
  SseEntity,
  SseOp,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  callQa,
  createQaCase,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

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

async function inboxOf(cookie: string): Promise<InboxList> {
  const response = await jsonRequest(
    `${auth.baseUrl}/workspaces/${f.ws}/inbox?tab=open`,
    cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as InboxList;
}

describe('받은함 qa_case_assigned', () => {
  it('만들기 담당자에게 알리고 만든 사람은 빼며 원천은 그 QA 건이다', async () => {
    const publish = vi.spyOn(auth.app.get(RealtimeBus), 'publish');
    const created = await createQaCase(f, f.member.cookie, {
      name: '담당 알림',
      assigneeIds: [f.member.id, f.teammate.id],
    });

    const teammateItems = (await inboxOf(f.teammate.cookie)).items.filter(
      (item) => item.kind === InboxKind.enum.qa_case_assigned,
    );
    expect(teammateItems).toHaveLength(1);
    expect(teammateItems[0]?.target).toMatchObject({
      type: 'qa_case',
      qaCaseId: created.id,
      qaCaseKey: created.key,
      name: '담당 알림',
    });

    const creatorItems = (await inboxOf(f.member.cookie)).items.filter(
      (item) => item.kind === InboxKind.enum.qa_case_assigned,
    );
    expect(creatorItems).toHaveLength(0);

    const row = await testDb.db.tenant(f.workspaceId).inboxItem.findFirst({
      where: {
        recipientId: f.teammate.id,
        kind: 'qa_case_assigned',
        qaCaseId: created.id,
      },
    });
    expect(row?.qaCaseId).toBe(created.id);

    expect(publish).toHaveBeenCalledWith(
      f.workspaceId,
      expect.objectContaining({
        entity: SseEntity.enum.qa_case,
        op: SseOp.enum.created,
        id: created.id,
      }),
      expect.objectContaining({
        entity: SseEntity.enum.inbox_item,
        op: SseOp.enum.created,
        id: f.teammate.id,
      }),
    );
    publish.mockRestore();
  });

  async function assignedNotices(cookie: string, qaCaseId: string) {
    return (await inboxOf(cookie)).items.filter(
      (item) =>
        item.kind === InboxKind.enum.qa_case_assigned &&
        item.target.type === InboxTargetType.QaCase &&
        item.target.qaCaseId === qaCaseId,
    );
  }

  async function setAssignees(qaCaseId: string, assigneeIds: string[]) {
    const response = await callQa(f, `/${qaCaseId}`, f.member.cookie, {
      method: 'PATCH',
      body: { assigneeIds },
    });
    expect(response.status).toBe(OK);
  }

  it('만든 뒤 추가하면 새 담당자에게만 알리고 다른 칸 수정은 알리지 않는다', async () => {
    const created = await createQaCase(f, f.member.cookie, {
      name: '담당 추가',
      assigneeIds: [f.teammate.id],
    });
    const [first] = await assignedNotices(f.teammate.cookie, created.id);
    const publish = vi.spyOn(auth.app.get(RealtimeBus), 'publish');
    await setAssignees(created.id, [f.teammate.id, f.owner.id, f.member.id]);
    expect(publish).toHaveBeenCalledWith(
      f.workspaceId,
      expect.objectContaining({ entity: SseEntity.enum.qa_case }),
      expect.objectContaining({
        entity: SseEntity.enum.inbox_item,
        id: f.owner.id,
      }),
    );
    publish.mockRestore();

    const owner = await assignedNotices(f.owner.cookie, created.id);
    expect(owner).toHaveLength(1);
    expect(await assignedNotices(f.member.cookie, created.id)).toHaveLength(0);
    expect(await assignedNotices(f.teammate.cookie, created.id)).toEqual([
      first,
    ]);

    const renamed = await callQa(f, `/${created.id}`, f.member.cookie, {
      method: 'PATCH',
      body: { name: '이름만 변경' },
    });
    expect(renamed.status).toBe(OK);
    const after = await assignedNotices(f.owner.cookie, created.id);
    expect(after.map((item) => item.createdAt)).toEqual(
      owner.map((item) => item.createdAt),
    );
  });

  it('뺐다가 다시 넣으면 해결한 알림도 미해결로 다시 온다', async () => {
    const created = await createQaCase(f, f.member.cookie, {
      name: '담당 복귀',
      assigneeIds: [f.member.id, f.owner.id],
    });
    await testDb.db.tenant(f.workspaceId).inboxItem.updateMany({
      where: { recipientId: f.owner.id, qaCaseId: created.id },
      data: { resolvedAt: new Date() },
    });
    await setAssignees(created.id, [f.member.id]);
    expect(await assignedNotices(f.owner.cookie, created.id)).toHaveLength(0);
    await setAssignees(created.id, [f.member.id, f.owner.id]);
    expect(await assignedNotices(f.owner.cookie, created.id)).toHaveLength(1);
  });
});

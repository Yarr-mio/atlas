import { InboxKind, SseEntity, SseOp, type InboxList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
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
});

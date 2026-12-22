import { InboxKind, type InboxList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { freshProject } from './support/dev-doc-fixture.ts';
import { callIssues, createIssue } from './support/issue-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONFLICT = 409;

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

async function inboxOf(cookie: string): Promise<InboxList> {
  const response = await jsonRequest(
    `${auth.baseUrl}/workspaces/${f.ws}/inbox?tab=open`,
    cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as InboxList;
}

describe('받은함 issue_assigned', () => {
  it('새 이슈 · 담당 추가 때 새로 담당이 된 사람만, 지정한 사람 자신은 빼고, 다시 지정되면 같은 행을 되살린다', async () => {
    const key = await freshProject(f, 'A');
    const issue = await createIssue(f, key, {
      title: '담당 알림',
      assigneeIds: [f.member.id, f.teammate.id],
    });
    const assignedTo = async (cookie: string) =>
      (await inboxOf(cookie)).items.filter(
        ({ kind, target }) =>
          kind === InboxKind.enum.issue_assigned &&
          'issueKey' in target &&
          target.issueKey === issue.key,
      );
    expect(await assignedTo(f.teammate.cookie)).toHaveLength(1);
    expect(await assignedTo(f.member.cookie)).toHaveLength(0);

    await tenant().inboxItem.updateMany({
      where: { recipientId: f.teammate.id, issueId: issue.id },
      data: { resolvedAt: new Date() },
    });
    expect(await assignedTo(f.teammate.cookie)).toHaveLength(0);
    const removed = await callIssues(f, key, `/${issue.number}`, {
      method: 'PATCH',
      body: { version: issue.version, assigneeIds: [f.member.id] },
    });
    expect(removed.status).toBe(OK);
    const readded = await callIssues(f, key, `/${issue.number}`, {
      method: 'PATCH',
      body: {
        version: issue.version + 1,
        assigneeIds: [f.member.id, f.teammate.id],
      },
    });
    expect(readded.status).toBe(OK);

    expect(await assignedTo(f.teammate.cookie)).toHaveLength(1);
    expect(
      await tenant().inboxItem.count({
        where: { recipientId: f.teammate.id, issueId: issue.id },
      }),
    ).toBe(1);
  });

  it('속성 패널 저장이 충돌 뒤 지금 값으로 다시 보내도 알림은 한 번(보낸 쪽 담당이 이미 있으면 새로 알리지 않는다)', async () => {
    const key = await freshProject(f, 'B');
    const issue = await createIssue(f, key, { title: '충돌 담당' });
    const patch = (version: number, body: Record<string, unknown>) =>
      callIssues(f, key, `/${issue.number}`, {
        method: 'PATCH',
        body: { version, ...body },
      });
    const assignedCount = () =>
      tenant().inboxItem.count({
        where: { recipientId: f.teammate.id, issueId: issue.id },
      });

    expect((await patch(issue.version, { title: '먼저 고침' })).status).toBe(
      OK,
    );
    const stale = await patch(issue.version, {
      assigneeIds: [f.teammate.id],
    });
    expect(stale.status).toBe(CONFLICT);
    expect(await assignedCount()).toBe(0);
    const retried = await patch(issue.version + 1, {
      assigneeIds: [f.teammate.id],
    });
    expect(retried.status).toBe(OK);
    expect(await assignedCount()).toBe(1);

    await tenant().inboxItem.updateMany({
      where: { recipientId: f.teammate.id, issueId: issue.id },
      data: { resolvedAt: new Date() },
    });
    const again = await patch(issue.version + 2, {
      assigneeIds: [f.teammate.id],
    });
    expect(again.status).toBe(OK);
    const rows = await tenant().inboxItem.findMany({
      where: { recipientId: f.teammate.id, issueId: issue.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.resolvedAt).not.toBeNull();
  });
});

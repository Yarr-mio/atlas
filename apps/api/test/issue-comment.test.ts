import {
  type InboxList,
  InboxTargetType,
  type IssueCommentEntry,
  type IssueTimeline,
  mentionToken,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { freshProject } from './support/dev-doc-fixture.ts';
import { callIssues, createIssue } from './support/issue-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  CREATED,
  NO_CONTENT,
  NOT_FOUND,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const FORBIDDEN = 403;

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

async function comment(
  key: string,
  number: number,
  body: string,
  cookie = f.member.cookie,
): Promise<IssueCommentEntry> {
  const response = await callIssues(f, key, `/${number}/comments`, {
    method: 'POST',
    body: { body },
    cookie,
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as IssueCommentEntry;
}

async function timeline(key: string, number: number) {
  const response = await callIssues(f, key, `/${number}/timeline`);
  expect(response.status).toBe(OK);
  return ((await response.json()) as IssueTimeline).items;
}

async function inboxOf(cookie: string): Promise<InboxList> {
  const response = await jsonRequest(
    `${auth.baseUrl}/workspaces/${f.ws}/inbox?tab=open`,
    cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as InboxList;
}

describe('이슈 댓글(타임라인)', () => {
  it('쓰고 고치고 지우면 타임라인이 시간순으로 따라온다', async () => {
    const key = await freshProject(f, 'C');
    const issue = await createIssue(f, key, { title: '댓글 이슈' });
    const first = await comment(key, issue.number, '첫 댓글');
    const second = await comment(
      key,
      issue.number,
      '두 번째',
      f.teammate.cookie,
    );

    expect(await timeline(key, issue.number)).toEqual([
      expect.objectContaining({
        type: 'comment',
        id: first.id,
        body: '첫 댓글',
        author: expect.objectContaining({ userId: f.member.id }),
        editedAt: null,
      }),
      expect.objectContaining({ id: second.id, body: '두 번째' }),
    ]);

    const edited = await callIssues(
      f,
      key,
      `/${issue.number}/comments/${first.id}`,
      { method: 'PATCH', body: { body: '고친 댓글' } },
    );
    expect(edited.status).toBe(OK);
    expect(await edited.json()).toMatchObject({
      body: '고친 댓글',
      editedAt: expect.any(String),
    });

    const removed = await callIssues(
      f,
      key,
      `/${issue.number}/comments/${second.id}`,
      { method: 'DELETE', cookie: f.teammate.cookie },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect((await timeline(key, issue.number)).map(({ id }) => id)).toEqual([
      first.id,
    ]);
  });

  it('남의 댓글은 고치거나 지울 수 없고(403), 없는 댓글은 404', async () => {
    const key = await freshProject(f, 'O');
    const issue = await createIssue(f, key, { title: '권한' });
    const mine = await comment(key, issue.number, '내 댓글');
    const path = `/${issue.number}/comments/${mine.id}`;

    const edit = await callIssues(f, key, path, {
      method: 'PATCH',
      body: { body: '남이 고침' },
      cookie: f.teammate.cookie,
    });
    expect(edit.status).toBe(FORBIDDEN);
    const remove = await callIssues(f, key, path, {
      method: 'DELETE',
      cookie: f.teammate.cookie,
    });
    expect(remove.status).toBe(FORBIDDEN);
    const missing = await callIssues(
      f,
      key,
      `/${issue.number}/comments/${issue.id}`,
      { method: 'DELETE' },
    );
    expect(missing.status).toBe(NOT_FOUND);
  });
});

describe('이슈 댓글 멘션 → 받은함', () => {
  it('멘션된 사람의 받은함에 이슈 대상(댓글 id)으로 보이고 목록은 200, 댓글을 지우면 항목도 빠진다', async () => {
    const key = await freshProject(f, 'N');
    const issue = await createIssue(f, key, { title: '멘션 이슈' });
    const teammate = await testDb.db.global.user.findUniqueOrThrow({
      where: { id: f.teammate.id },
      select: { name: true },
    });
    const entry = await comment(
      key,
      issue.number,
      `${mentionToken(teammate.name, f.teammate.id)} 확인 부탁`,
    );

    const items = (await inboxOf(f.teammate.cookie)).items.filter(
      ({ target }) =>
        target.type === InboxTargetType.Issue && target.issueKey === issue.key,
    );
    expect(items).toEqual([
      expect.objectContaining({
        kind: 'mention',
        actor: expect.objectContaining({ id: f.member.id }),
        target: expect.objectContaining({
          type: InboxTargetType.Issue,
          projectKey: key,
          issueNumber: issue.number,
          title: '멘션 이슈',
          summary: `@${teammate.name} 확인 부탁`,
          entryId: entry.id,
          deleted: false,
        }),
      }),
    ]);

    const removed = await callIssues(
      f,
      key,
      `/${issue.number}/comments/${entry.id}`,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);
    const after = (await inboxOf(f.teammate.cookie)).items.filter(
      ({ target }) =>
        target.type === InboxTargetType.Issue && target.issueKey === issue.key,
    );
    expect(after).toEqual([]);
  });
});

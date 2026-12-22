import {
  ErrorCode,
  InboxKind,
  type InboxList,
  type PostStatusUpdateResult,
  type StatusUpdateList,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { freshProject, problemOf } from './support/dev-doc-fixture.ts';
import { callIssues, createIssue, readIssue } from './support/issue-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  CREATED,
  NOT_FOUND,
  OK,
  PROJECT_KEY,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const HOUR_MS = 3_600_000;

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

async function post(
  key: string,
  number: number,
  body: Record<string, unknown>,
  cookie = f.member.cookie,
): Promise<PostStatusUpdateResult> {
  const response = await callIssues(f, key, `/${number}/updates`, {
    method: 'POST',
    body,
    cookie,
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as PostStatusUpdateResult;
}

async function inboxOf(cookie: string): Promise<InboxList> {
  const response = await jsonRequest(
    `${auth.baseUrl}/workspaces/${f.ws}/inbox?tab=open`,
    cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as InboxList;
}

describe('진행 기록 · 작업 점유(I-2 · I-4)', () => {
  it('start → 점유 + in_progress, blocked → 막힘, progress → 풀림 · 연장, done → 완료 · 해제', async () => {
    const key = await freshProject(f, 'K');
    const issue = await createIssue(f, key, { title: '채팅 API' });

    const started = await post(key, issue.number, {
      kind: 'start',
      summary: '작업 시작',
      branch: 'feat/ATLAS-1-chat',
    });
    expect(started.issue).toMatchObject({
      status: 'in_progress',
      claim: { user: { userId: f.member.id } },
    });
    expect(started.update).toMatchObject({
      kind: 'start',
      statusFrom: 'todo',
      statusTo: 'in_progress',
      actor: { userId: f.member.id },
    });
    const firstExpiry = started.issue.claim!.expiresAt;

    const blocked = await post(key, issue.number, {
      kind: 'blocked',
      summary: '서버 API 대기',
    });
    expect(blocked.issue).toMatchObject({
      blocked: true,
      blockedReason: '서버 API 대기',
    });
    const progress = await post(key, issue.number, {
      kind: 'progress',
      summary: '재연결 처리 중',
    });
    expect(progress.issue).toMatchObject({
      blocked: false,
      blockedReason: null,
    });
    expect(progress.issue.claim!.expiresAt >= firstExpiry).toBe(true);
    expect(progress.issue.lastUpdate).toMatchObject({
      kind: 'progress',
      summary: '재연결 처리 중',
    });

    const done = await post(key, issue.number, {
      kind: 'done',
      summary: '완료',
    });
    expect(done.issue).toMatchObject({ status: 'done', claim: null });
    const list = await callIssues(f, key, `/${issue.number}/updates`);
    const updates = (await list.json()) as StatusUpdateList;
    expect(updates.items.map(({ kind }) => kind)).toEqual([
      'start',
      'blocked',
      'progress',
      'done',
    ]);
  });

  it('점유가 만료돼도 남고, 점유한 사람이 다시 기록하면 연장된다', async () => {
    const key = await freshProject(f, 'E');
    const issue = await createIssue(f, key, { title: '만료' });
    await post(key, issue.number, { kind: 'start', summary: '시작' });
    await tenant().issueClaim.update({
      where: { issueId: issue.id },
      data: { expiresAt: new Date(Date.now() - HOUR_MS) },
    });
    const expired = await readIssue(f, key, issue.number);
    expect(new Date(expired.claim!.expiresAt).getTime()).toBeLessThan(
      Date.now(),
    );

    const renewed = await post(key, issue.number, {
      kind: 'progress',
      summary: '돌아옴',
    });
    expect(new Date(renewed.issue.claim!.expiresAt).getTime()).toBeGreaterThan(
      Date.now(),
    );
  });

  it('다른 사람이 점유 중이어도 막지 않고 알리며, start면 점유를 넘겨받는다', async () => {
    const key = await freshProject(f, 'O');
    const issue = await createIssue(f, key, { title: '같이' });
    await post(key, issue.number, { kind: 'start', summary: '민석 시작' });

    const other = await post(
      key,
      issue.number,
      { kind: 'progress', summary: '지수 진척' },
      f.teammate.cookie,
    );
    expect(other.otherClaim).toEqual({
      userId: f.member.id,
      name: expect.any(String) as string,
    });
    expect(other.issue.claim!.user.userId).toBe(f.member.id);

    const taken = await post(
      key,
      issue.number,
      { kind: 'start', summary: '지수가 이어받음' },
      f.teammate.cookie,
    );
    expect(taken.otherClaim?.userId).toBe(f.member.id);
    expect(taken.issue.claim!.user.userId).toBe(f.teammate.id);
  });

  it('인계: 다음 할 일 필수, 담당을 바꾸면 점유 해제 · 담당 변경 · issue_handoff만', async () => {
    const key = await freshProject(f, 'H');
    const issue = await createIssue(f, key, {
      title: '인계 이슈',
      assigneeIds: [f.member.id],
    });
    await post(key, issue.number, { kind: 'start', summary: '시작' });
    const missing = await callIssues(f, key, `/${issue.number}/updates`, {
      method: 'POST',
      body: { kind: 'handoff' },
    });
    expect((await problemOf(missing, BAD_REQUEST)).code).toBe(
      ErrorCode.RequestInvalid,
    );

    const handoff = await post(key, issue.number, {
      kind: 'handoff',
      next: '리플레이 API 붙이기',
      blockers: 'iOS 복귀 때 close가 늦다',
      commitSha: 'a1b2c3d',
      links: ['[[채팅 API 설계]]'],
      assigneeIds: [f.teammate.id],
    });
    expect(handoff.issue).toMatchObject({
      claim: null,
      assignees: [{ userId: f.teammate.id }],
    });
    expect(handoff.update).toMatchObject({
      kind: 'handoff',
      summary: '리플레이 API 붙이기',
      next: '리플레이 API 붙이기',
      blockers: 'iOS 복귀 때 close가 늦다',
      commitSha: 'a1b2c3d',
      links: ['[[채팅 API 설계]]'],
    });
    const items = (await inboxOf(f.teammate.cookie)).items.filter(
      ({ target }) => 'issueKey' in target && target.issueKey === issue.key,
    );
    expect(items.map(({ kind }) => kind)).toEqual([
      InboxKind.enum.issue_handoff,
    ]);
    expect(items[0]?.target).toMatchObject({ summary: '리플레이 API 붙이기' });
  });
});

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

  it('다른 팀 사람은 진행 기록을 읽거나 남길 수 없다(404)', async () => {
    const issue = await createIssue(f, PROJECT_KEY, { title: '팀 A 기록' });
    for (const [method, body] of [
      ['GET', undefined],
      ['POST', { kind: 'progress', summary: 'x' }],
    ] as const) {
      const response = await callIssues(
        f,
        PROJECT_KEY,
        `/${issue.number}/updates`,
        {
          method,
          body,
          cookie: f.otherTeamMember.cookie,
        },
      );
      expect(response.status).toBe(NOT_FOUND);
    }
  });
});

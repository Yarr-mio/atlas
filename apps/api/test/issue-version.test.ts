import {
  ErrorCode,
  type IssueDetail,
  type PostStatusUpdateResult,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { freshProject, problemOf } from './support/dev-doc-fixture.ts';
import {
  boardColumn,
  callIssues,
  createIssue,
  readIssue,
} from './support/issue-fixture.ts';
import { untilLockWaited, untilLockWaiters } from './support/lock-wait.ts';
import {
  CREATED,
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
const SAVERS = 4;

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
): Promise<PostStatusUpdateResult> {
  const response = await callIssues(f, key, `/${number}/updates`, {
    method: 'POST',
    body,
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as PostStatusUpdateResult;
}

describe('기록과 version(W12-fix1)', () => {
  it('기록과 담당이 그대로인 인계는 version을 올리지 않고 updatedAt만 바꾼다', async () => {
    const key = await freshProject(f, 'V');
    const { number, version, updatedAt } = await createIssue(f, key, {
      title: '함께 고치기',
      assigneeIds: [f.teammate.id],
    });
    const seen = [updatedAt];
    for (const body of [
      { kind: 'start', summary: '시작' },
      { kind: 'progress', summary: '진척' },
      { kind: 'blocked', summary: '대기' },
      { kind: 'handoff', next: '이어서' },
      { kind: 'handoff', next: '이어서', assigneeIds: [f.teammate.id] },
      { kind: 'done', summary: '완료' },
    ]) {
      const { issue } = await post(key, number, body);
      expect(issue.version).toBe(version);
      seen.push(issue.updatedAt);
    }
    expect(seen).toEqual([...new Set(seen)].sort());
  });

  it('옮기기 전에 읽은 version으로 고칠 수 있고, 고친 뒤에는 옛 version이 409다', async () => {
    const key = await freshProject(f, 'M');
    const issue = await createIssue(f, key, { title: '옮기고 고치기' });
    const moved = await callIssues(f, key, `/${issue.number}/move`, {
      method: 'POST',
      body: { status: 'in_review' },
    });
    const now = (await moved.json()) as IssueDetail;
    expect(now.version).toBe(issue.version);
    expect(now.updatedAt > issue.updatedAt).toBe(true);

    const patch = (body: Record<string, unknown>) =>
      callIssues(f, key, `/${issue.number}`, { method: 'PATCH', body });
    const saved = await patch({ version: issue.version, bodyMd: '새 설명' });
    expect(saved.status).toBe(OK);
    expect(await saved.json()).toMatchObject({
      version: issue.version + 1,
      bodyMd: '새 설명',
      status: 'in_review',
    });
    const stale = await patch({ version: issue.version, priority: 'high' });
    expect((await problemOf(stale, CONFLICT)).code).toBe(
      ErrorCode.IssueVersionConflict,
    );
  });

  it('담당이 바뀌는 인계는 version을 올려, 인계 전에 읽은 담당 목록으로 인계받은 사람을 빼지 못한다', async () => {
    const key = await freshProject(f, 'H');
    const issue = await createIssue(f, key, {
      title: '넘기는 일',
      assigneeIds: [f.member.id],
    });
    const { issue: handed } = await post(key, issue.number, {
      kind: 'handoff',
      next: '이어서',
      assigneeIds: [f.teammate.id],
    });
    expect(handed.version).toBe(issue.version + 1);

    const stale = await callIssues(f, key, `/${issue.number}`, {
      method: 'PATCH',
      body: { version: issue.version, assigneeIds: [f.member.id] },
    });
    expect(await problemOf(stale, CONFLICT)).toMatchObject({
      code: ErrorCode.IssueVersionConflict,
      current: { version: handed.version },
    });
    const { assignees } = await readIssue(f, key, issue.number);
    expect(assignees.map(({ userId }) => userId)).toEqual([f.teammate.id]);
  });

  it('속성에서 상태를 저장하는 사이 카드가 옮겨져도 옮겨진 뒤의 상태를 보고 새 열 맨 아래에 놓는다', async () => {
    const key = await freshProject(f, 'W');
    const issue = await createIssue(f, key, { title: '옮겨지는 카드' });
    const rest = await createIssue(f, key, { title: '남은 카드' });
    const { saving } = await tenant().$transaction(async (tx) => {
      await tx.issue.update({
        where: { id: issue.id },
        data: { status: 'done' },
      });
      const patch = callIssues(f, key, `/${issue.number}`, {
        method: 'PATCH',
        body: { version: issue.version, status: 'todo' },
      });
      await untilLockWaited(testDb);
      return { saving: patch };
    });
    expect((await saving).status).toBe(OK);
    expect(await boardColumn(f, key, 'todo')).toEqual([
      rest.number,
      issue.number,
    ]);
  });

  it('같은 version으로 동시에 저장하면 하나만 성공하고 나머지는 409와 저장된 값을 받는다', async () => {
    const key = await freshProject(f, 'C');
    const issue = await createIssue(f, key, { title: '원래 제목' });
    // 모두 version 확인을 지나 이슈 행 잠금 앞에 모인 뒤에 풀어 준다
    const { saving } = await tenant().$transaction(async (tx) => {
      await tx.issue.update({
        where: { id: issue.id },
        data: { title: issue.title },
      });
      const patches = Array.from({ length: SAVERS }, (_, index) =>
        callIssues(f, key, `/${issue.number}`, {
          method: 'PATCH',
          body: { version: issue.version, title: `제목 ${index}` },
        }),
      );
      await untilLockWaiters(testDb, SAVERS);
      return { saving: patches };
    });
    const responses = await Promise.all(saving);

    const saved = responses.filter(({ status }) => status === OK);
    expect(saved).toHaveLength(1);
    const { title } = (await saved[0]?.json()) as IssueDetail;
    for (const lost of responses.filter((res) => !saved.includes(res))) {
      expect(await problemOf(lost, CONFLICT)).toMatchObject({
        code: ErrorCode.IssueVersionConflict,
        current: { version: issue.version + 1, title },
      });
    }
    expect(await readIssue(f, key, issue.number)).toMatchObject({
      version: issue.version + 1,
      title,
    });
  });

  it('막힘은 진척 · 종료 기록이나 속성 고치기로 풀리고, 인계로는 풀리지 않는다(결정 7-2)', async () => {
    const key = await freshProject(f, 'B');
    const issue = await createIssue(f, key, { title: '막힘' });
    const block = () =>
      post(key, issue.number, { kind: 'blocked', summary: '서버 대기' });
    const FREE = { blocked: false, blockedReason: null };

    await block();
    const handoff = { kind: 'handoff', next: '이어서' };
    expect((await post(key, issue.number, handoff)).issue).toMatchObject({
      blocked: true,
      blockedReason: '서버 대기',
    });
    const progress = { kind: 'progress', summary: '다시 진행' };
    expect((await post(key, issue.number, progress)).issue).toMatchObject(FREE);
    await block();
    const done = { kind: 'done', summary: '완료' };
    expect((await post(key, issue.number, done)).issue).toMatchObject(FREE);
    const { issue: again } = await block();
    const direct = await callIssues(f, key, `/${issue.number}`, {
      method: 'PATCH',
      body: { version: again.version, blocked: false },
    });
    expect(await direct.json()).toMatchObject(FREE);
  });
});

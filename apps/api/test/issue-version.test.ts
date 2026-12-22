import { ErrorCode, type PostStatusUpdateResult } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { freshProject, problemOf } from './support/dev-doc-fixture.ts';
import {
  boardColumn,
  callIssues,
  createIssue,
  readIssue,
} from './support/issue-fixture.ts';
import {
  BAD_REQUEST,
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
/** PATCH가 이슈를 읽고 행 잠금을 기다리게 될 때까지 */
const PATCH_WAIT_MS = 300;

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
  it('기록 · 인계 · 옮기기는 version을 올리지 않고 updatedAt만 바꿔, 기록 전에 읽은 version으로 고칠 수 있다', async () => {
    const key = await freshProject(f, 'V');
    const issue = await createIssue(f, key, { title: '함께 고치기' });
    let { updatedAt } = issue;
    const expectTouched = async () => {
      const now = await readIssue(f, key, issue.number);
      expect(now.version).toBe(issue.version);
      expect(now.updatedAt > updatedAt).toBe(true);
      updatedAt = now.updatedAt;
    };
    for (const body of [
      { kind: 'start', summary: '시작' },
      { kind: 'progress', summary: '진척' },
      { kind: 'blocked', summary: '대기' },
      { kind: 'handoff', next: '이어서', assigneeIds: [f.teammate.id] },
      { kind: 'done', summary: '완료' },
    ]) {
      await post(key, issue.number, body);
      await expectTouched();
    }
    const moved = await callIssues(f, key, `/${issue.number}/move`, {
      method: 'POST',
      body: { status: 'in_review' },
    });
    expect(moved.status).toBeLessThan(BAD_REQUEST);
    await expectTouched();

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
      await new Promise((resolve) => setTimeout(resolve, PATCH_WAIT_MS));
      return { saving: patch };
    });
    expect((await saving).status).toBe(OK);
    expect(await boardColumn(f, key, 'todo')).toEqual([
      rest.number,
      issue.number,
    ]);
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

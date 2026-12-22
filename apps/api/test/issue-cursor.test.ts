import type { IssueList, IssuePriority, IssueSort } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { freshProject } from './support/dev-doc-fixture.ts';
import { callIssues, createIssue } from './support/issue-fixture.ts';
import {
  BAD_REQUEST,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const PRIORITIES: IssuePriority[] = ['low', 'high', 'high', 'urgent', 'medium'];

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

async function pageOf(key: string, sort: IssueSort, cursor?: string | null) {
  const next = cursor ? `&cursor=${cursor}` : '';
  const response = await callIssues(f, key, `?sort=${sort}&limit=2${next}`);
  expect(response.status).toBe(OK);
  const { items, nextCursor } = (await response.json()) as IssueList;
  return { numbers: items.map(({ number }) => number), nextCursor };
}

/** 이슈 1~5(우선순위는 PRIORITIES 순) */
async function seeded(prefix: string): Promise<string> {
  const key = await freshProject(f, prefix);
  for (const priority of PRIORITIES) {
    await createIssue(f, key, { title: priority, priority });
  }
  return key;
}

async function patchTitle(key: string, number: number) {
  const response = await callIssues(f, key, `/${number}`, {
    method: 'PATCH',
    body: { version: 1, title: '그 사이 고침' },
  });
  expect(response.status).toBe(OK);
}

describe('목록 커서(W12-fix1, 결정 10)', () => {
  it.each<[IssueSort, number[]]>([
    ['updated', [5, 4, 3, 2, 1]],
    ['created', [5, 4, 3, 2, 1]],
    ['priority', [4, 3, 2, 5, 1]],
    ['number', [5, 4, 3, 2, 1]],
  ])(
    '%s: 끝까지 넘기면 모두 한 번씩, 정렬 순서대로',
    async (sort, expected) => {
      const key = await seeded('C');
      const seen: number[] = [];
      let cursor: string | null | undefined;
      do {
        const page = await pageOf(key, sort, cursor);
        seen.push(...page.numbers);
        cursor = page.nextCursor;
      } while (cursor);
      expect(seen).toEqual(expected);
    },
  );

  it('같은 시각에 바뀐 이슈들도 겹치거나 빠지지 않는다', async () => {
    const key = await seeded('S');
    await testDb.db.tenant(f.workspaceId).issue.updateMany({
      where: { project: { key } },
      data: { updatedAt: new Date() },
    });
    const first = await pageOf(key, 'updated');
    const second = await pageOf(key, 'updated', first.nextCursor);
    expect([...first.numbers, ...second.numbers]).toEqual([5, 4, 3, 2]);
  });

  it('쪽을 넘기는 사이 이슈가 고쳐지거나 새로 생겨도 나머지가 겹치거나 빠지지 않는다', async () => {
    const key = await seeded('M');
    const first = await pageOf(key, 'updated');
    expect(first.numbers).toEqual([5, 4]);
    await patchTitle(key, 1);
    await createIssue(f, key, { title: '새 이슈' });
    const second = await pageOf(key, 'updated', first.nextCursor);
    expect(second).toEqual({ numbers: [3, 2], nextCursor: null });
  });

  it('읽을 수 없는 커서 · 다른 정렬의 커서는 400', async () => {
    const key = await seeded('X');
    const { nextCursor } = await pageOf(key, 'updated');
    for (const query of ['?cursor=50', `?sort=priority&cursor=${nextCursor}`]) {
      expect((await callIssues(f, key, query)).status).toBe(BAD_REQUEST);
    }
  });
});

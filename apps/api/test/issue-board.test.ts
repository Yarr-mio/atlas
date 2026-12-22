import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  addRepository,
  createBranch,
  freshProject,
} from './support/dev-doc-fixture.ts';
import {
  boardColumn,
  callIssues,
  createIssue,
  listNumbers,
} from './support/issue-fixture.ts';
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

const SAME_RANK = 'a0';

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

function move(key: string, number: number, body: Record<string, unknown>) {
  return callIssues(f, key, `/${number}/move`, { method: 'POST', body });
}

/** 이슈를 브랜치 폴더에 잇는다(issue_branch, 잇는 화면은 W13-02) */
async function linkBranch(issueId: string, devBranchId: string) {
  await testDb.db.tenant(f.workspaceId).issueBranch.create({
    data: { workspaceId: f.workspaceId, issueId, devBranchId },
  });
}

describe('보드 rank 겹침(#307 리뷰 권함)', () => {
  it('rank가 겹쳐도 번호 순으로 늘 같고, 겹친 카드 사이에 끼워 넣을 수 있다', async () => {
    const key = await freshProject(f, 'R');
    const [one, two, three] = [
      await createIssue(f, key, { title: '하나' }),
      await createIssue(f, key, { title: '둘' }),
      await createIssue(f, key, { title: '셋' }),
    ];
    await testDb.db.tenant(f.workspaceId).issue.updateMany({
      where: { id: { in: [one.id, two.id] } },
      data: { rank: SAME_RANK },
    });
    expect(await boardColumn(f, key, 'todo')).toEqual([1, 2, 3]);

    const response = await move(key, three.number, {
      status: 'todo',
      afterNumber: one.number,
      beforeNumber: two.number,
    });
    expect(response.status).toBe(OK);
    expect(await boardColumn(f, key, 'todo')).toEqual([1, 3, 2]);
  });
});

describe('브랜치 · 레포 필터(G06)', () => {
  it('목록 · 보드 모두 브랜치 폴더 · 레포로 거른다', async () => {
    const key = await freshProject(f, 'B');
    const fe = await addRepository(f, key, {
      fullName: 'org/atlas-web',
      alias: 'FE',
    });
    const be = await addRepository(f, key, {
      fullName: 'org/atlas-api',
      alias: 'BE',
    });
    const feBranch = await createBranch(f, key, {
      name: 'feat/ui',
      repositoryId: fe.id,
    });
    const beBranch = await createBranch(f, key, {
      name: 'feat/api',
      repositoryId: be.id,
    });
    const ui = await createIssue(f, key, { title: 'ui' });
    const api = await createIssue(f, key, { title: 'api' });
    await createIssue(f, key, { title: '이은 브랜치 없음' });
    await linkBranch(ui.id, feBranch.id);
    await linkBranch(api.id, beBranch.id);

    expect(await listNumbers(f, key, `?branch=${feBranch.id}`)).toEqual([1]);
    expect(
      await listNumbers(f, key, `?branch=${feBranch.id},${beBranch.id}`),
    ).toEqual([2, 1]);
    expect(await listNumbers(f, key, `?repo=${be.id}`)).toEqual([2]);

    const board = await callIssues(f, key, `/board?repo=${fe.id}&status=todo`);
    expect(board.status).toBe(OK);
    const columns = (
      (await board.json()) as {
        columns: { status: string; issues: { number: number }[] }[];
      }
    ).columns;
    expect(
      columns.flatMap(({ issues }) => issues.map(({ number }) => number)),
    ).toEqual([1]);
  });
});

describe('이슈 번호 상한(#307 리뷰 권함)', () => {
  it('Postgres int를 넘는 번호는 500이 아니라 400', async () => {
    const key = await freshProject(f, 'M');
    const response = await callIssues(f, key, '/3000000000');
    expect(response.status).toBe(BAD_REQUEST);
  });
});

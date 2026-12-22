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
const CONCURRENT_ROUNDS = 5;
/** 다섯 번 돌며 프로젝트를 새로 만든다(전체 검사 부하에서도 넉넉하게, issue-parent와 같은 값) */
const ROUNDS_TIMEOUT_MS = 30_000;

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

describe('동시 옮기기(#309 리뷰 권함)', () => {
  it(
    'rank가 겹친 열에서 두 사람이 동시에 옮겨도 어느 순서로 처리하든 같은 결과다',
    async () => {
      for (let round = 0; round < CONCURRENT_ROUNDS; round += 1) {
        const key = await freshProject(f, 'C');
        const cards = [];
        for (const title of ['하나', '둘', '셋', '넷']) {
          cards.push(await createIssue(f, key, { title }));
        }
        const [one, two, three, four] = cards;
        await testDb.db.tenant(f.workspaceId).issue.updateMany({
          where: { id: { in: cards.map(({ id }) => id) } },
          data: { rank: SAME_RANK },
        });
        const responses = await Promise.all([
          move(key, one!.number, {
            status: 'todo',
            afterNumber: three!.number,
            beforeNumber: four!.number,
          }),
          move(key, four!.number, {
            status: 'todo',
            afterNumber: null,
            beforeNumber: two!.number,
          }),
        ]);
        expect(responses.map(({ status }) => status)).toEqual([OK, OK]);
        expect(await boardColumn(f, key, 'todo')).toEqual([4, 2, 3, 1]);
      }
    },
    ROUNDS_TIMEOUT_MS,
  );
});

describe('브랜치 · 레포 필터(G06)', () => {
  it('목록 · 보드 모두 브랜치 폴더 · 레포로 거르고, 상위 없음(topLevel, #310)과 함께 걸린다', async () => {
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
    const child = await createIssue(f, key, {
      title: 'ui 하위',
      parentNumber: ui.number,
    });
    await linkBranch(child.id, feBranch.id);
    expect(
      await listNumbers(f, key, `?branch=${feBranch.id}&sort=number`),
    ).toEqual([4, 1]);
    expect(
      await listNumbers(f, key, `?branch=${feBranch.id}&topLevel=true`),
    ).toEqual([1]);
  });
});

describe('담당 필터(G06): 여러 명 · 담당 없음', () => {
  it('고른 사람 중 하나라도 담당이면 나오고, none은 담당 없는 이슈를 더한다(목록 · 보드)', async () => {
    const key = await freshProject(f, 'A');
    const [me, other] = [f.member.id, f.owner.id];
    await createIssue(f, key, { title: '내 것', assigneeIds: [me] });
    await createIssue(f, key, { title: '남의 것', assigneeIds: [other] });
    await createIssue(f, key, { title: '함께', assigneeIds: [me, other] });
    await createIssue(f, key, { title: '담당 없음' });
    const numbers = (query: string) =>
      listNumbers(f, key, `?sort=number&${query}`);

    expect(await numbers('assignee=me')).toEqual([3, 1]);
    expect(await numbers(`assignee=${other}`)).toEqual([3, 2]);
    expect(await numbers(`assignee=me,${other}`)).toEqual([3, 2, 1]);
    expect(await numbers('assignee=none')).toEqual([4]);
    expect(await numbers('assignee=me,none')).toEqual([4, 3, 1]);
    expect(await numbers(`assignee=${crypto.randomUUID()}`)).toEqual([]);
    expect(await numbers('assignee=me,none&q=담당')).toEqual([4]);

    const board = await callIssues(f, key, `/board?assignee=${other},none`);
    expect(board.status).toBe(OK);
    const { columns } = (await board.json()) as {
      columns: { issues: { number: number }[] }[];
    };
    expect(
      columns.flatMap(({ issues }) => issues.map(({ number }) => number)),
    ).toEqual([2, 3, 4]);
    const wrong = await callIssues(f, key, '?assignee=me,준호');
    expect(wrong.status).toBe(BAD_REQUEST);
  });
});

describe('이슈 번호 상한(#307 리뷰 권함)', () => {
  it('Postgres int를 넘는 번호는 500이 아니라 400', async () => {
    const key = await freshProject(f, 'M');
    const response = await callIssues(f, key, '/3000000000');
    expect(response.status).toBe(BAD_REQUEST);
  });
});

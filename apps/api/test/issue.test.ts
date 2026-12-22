import { ErrorCode, type IssueDetail, type Label } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  callProject,
  freshProject,
  problemOf,
} from './support/dev-doc-fixture.ts';
import {
  boardColumn,
  callIssues,
  createIssue,
  listNumbers,
  readIssue,
} from './support/issue-fixture.ts';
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

const CONFLICT = 409;
const CONCURRENT = 6;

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

function patch(key: string, number: number, body: Record<string, unknown>) {
  return callIssues(f, key, `/${number}`, { method: 'PATCH', body });
}

function move(key: string, number: number, body: Record<string, unknown>) {
  return callIssues(f, key, `/${number}/move`, { method: 'POST', body });
}

describe('만들기 · 번호(I-6)', () => {
  it('번호는 프로젝트 순번이고 키는 ATLAS-n, 만든 사람 · 담당 · 라벨이 담긴다', async () => {
    const key = await freshProject(f, 'N');
    const labelResponse = await callProject(
      f,
      `${key}/labels`,
      f.member.cookie,
      {
        method: 'POST',
        body: { name: 'ui', color: 'info' },
      },
    );
    expect(labelResponse.status).toBe(CREATED);
    const label = (await labelResponse.json()) as Label;

    const first = await createIssue(f, key, {
      title: '재연결 중 상태 표시',
      bodyMd: '소켓이 끊기면 보여 준다',
      assigneeIds: [f.member.id, f.teammate.id],
      labelIds: [label.id],
    });
    const second = await createIssue(f, key, { title: '두 번째' });

    expect(first).toMatchObject({
      number: 1,
      key: `${key}-1`,
      status: 'todo',
      priority: 'medium',
      version: 1,
      blocked: false,
      parent: null,
      claim: null,
      stale: false,
      lastUpdate: null,
      labels: [{ id: label.id, name: 'ui', color: 'info' }],
      createdBy: { userId: f.member.id },
      bodyMd: '소켓이 끊기면 보여 준다',
    });
    expect(first.assignees.map(({ userId }) => userId).sort()).toEqual(
      [f.member.id, f.teammate.id].sort(),
    );
    expect(second.number).toBe(2);
    expect((await readIssue(f, key, 1)).title).toBe('재연결 중 상태 표시');
  });

  it('동시에 만들어도 번호가 겹치지 않는다', async () => {
    const key = await freshProject(f, 'C');
    const created = await Promise.all(
      Array.from({ length: CONCURRENT }, (_, index) =>
        createIssue(f, key, { title: `동시 ${index}` }),
      ),
    );
    expect(created.map(({ number }) => number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: CONCURRENT }, (_, index) => index + 1),
    );
  });

  it('담당은 팀원만, 라벨은 이 프로젝트 것만', async () => {
    const key = await freshProject(f, 'A');
    const outsider = await callIssues(f, key, '', {
      method: 'POST',
      body: { title: 'x', assigneeIds: [f.outsider.id] },
    });
    expect((await problemOf(outsider, BAD_REQUEST)).code).toBe(
      ErrorCode.IssueAssigneeNotMember,
    );
    const label = await callIssues(f, key, '', {
      method: 'POST',
      body: { title: 'x', labelIds: [crypto.randomUUID()] },
    });
    expect((await problemOf(label, BAD_REQUEST)).code).toBe(
      ErrorCode.IssueLabelInvalid,
    );
  });
});

describe('고치기 · version(S-8)', () => {
  it('version이 다르면 409와 지금 값, 맞으면 고치고 version이 오른다', async () => {
    const key = await freshProject(f, 'V');
    const issue = await createIssue(f, key, { title: '처음' });
    const ok = await patch(key, issue.number, {
      version: issue.version,
      title: '고침',
      blocked: true,
      blockedReason: 'API 대기',
    });
    expect(ok.status).toBe(OK);
    const updated = (await ok.json()) as IssueDetail;
    expect(updated).toMatchObject({
      title: '고침',
      version: 2,
      blocked: true,
      blockedReason: 'API 대기',
    });

    const stale = await patch(key, issue.number, {
      version: issue.version,
      title: '늦은 고침',
    });
    const problem = (await problemOf(stale, CONFLICT)) as {
      code: string;
      current: IssueDetail;
    };
    expect(problem.code).toBe(ErrorCode.IssueVersionConflict);
    expect(problem.current).toMatchObject({ title: '고침', version: 2 });
  });

  it('하위 이슈는 1단계까지: 하위의 하위 · 하위가 있는 이슈를 하위로 · 자기 자신은 거부', async () => {
    const key = await freshProject(f, 'H');
    const parent = await createIssue(f, key, { title: '상위' });
    const child = await createIssue(f, key, {
      title: '하위',
      parentNumber: parent.number,
    });
    expect(child.parent).toEqual({
      number: parent.number,
      key: parent.key,
      title: '상위',
    });
    expect((await readIssue(f, key, parent.number)).children).toEqual([
      { number: child.number, key: child.key, title: '하위', status: 'todo' },
    ]);

    const grandchild = await callIssues(f, key, '', {
      method: 'POST',
      body: { title: '손자', parentNumber: child.number },
    });
    expect((await problemOf(grandchild, BAD_REQUEST)).code).toBe(
      ErrorCode.IssueParentInvalid,
    );
    const other = await createIssue(f, key, { title: '다른 상위' });
    const nested = await patch(key, parent.number, {
      version: parent.version,
      parentNumber: other.number,
    });
    expect((await problemOf(nested, BAD_REQUEST)).code).toBe(
      ErrorCode.IssueParentInvalid,
    );
    const self = await patch(key, other.number, {
      version: other.version,
      parentNumber: other.number,
    });
    expect((await problemOf(self, BAD_REQUEST)).code).toBe(
      ErrorCode.IssueParentInvalid,
    );
  });
});

describe('보드 옮기기(rank)', () => {
  it('같은 열 안에서 · 다른 열로 옮기면 그 카드 하나만 바뀐다', async () => {
    const key = await freshProject(f, 'B');
    const [a, b, c] = [
      await createIssue(f, key, { title: 'a' }),
      await createIssue(f, key, { title: 'b' }),
      await createIssue(f, key, { title: 'c' }),
    ];
    expect(await boardColumn(f, key, 'todo')).toEqual([1, 2, 3]);

    const toTop = await move(key, c.number, {
      status: 'todo',
      afterNumber: null,
      beforeNumber: a.number,
    });
    expect(toTop.status).toBe(OK);
    expect(await boardColumn(f, key, 'todo')).toEqual([3, 1, 2]);
    expect((await readIssue(f, key, a.number)).rank).toBe(a.rank);

    const between = await move(key, b.number, {
      status: 'in_progress',
      afterNumber: null,
      beforeNumber: null,
    });
    expect(((await between.json()) as IssueDetail).status).toBe('in_progress');
    await move(key, a.number, {
      status: 'in_progress',
      afterNumber: b.number,
      beforeNumber: null,
    });
    expect(await boardColumn(f, key, 'in_progress')).toEqual([2, 1]);
    expect(await boardColumn(f, key, 'todo')).toEqual([3]);
  });
});

describe('목록 · 다른 팀', () => {
  it('상태 · 담당(me) 필터와 커서', async () => {
    const key = await freshProject(f, 'L');
    await createIssue(f, key, { title: '내 것', assigneeIds: [f.member.id] });
    await createIssue(f, key, { title: '남의 것', status: 'backlog' });
    await createIssue(f, key, { title: '세 번째' });

    expect(await listNumbers(f, key, '?assignee=me')).toEqual([1]);
    expect(await listNumbers(f, key, '?status=backlog')).toEqual([2]);
    const firstPage = await callIssues(f, key, '?sort=number&limit=2');
    const page = (await firstPage.json()) as {
      items: { number: number }[];
      nextCursor: string | null;
    };
    expect(page.items.map(({ number }) => number)).toEqual([3, 2]);
    expect(
      await listNumbers(
        f,
        key,
        `?sort=number&limit=2&cursor=${page.nextCursor}`,
      ),
    ).toEqual([1]);
  });

  it('다른 팀 사람은 이 팀 이슈를 못 보고 못 만든다(404)', async () => {
    const issue = await createIssue(f, PROJECT_KEY, { title: '팀 A 이슈' });
    const outsider = f.otherTeamMember.cookie;
    const write = { title: 'x', version: 1 };
    for (const [path, method, body] of [
      ['', 'GET', undefined],
      ['/board', 'GET', undefined],
      [`/${issue.number}`, 'GET', undefined],
      [`/${issue.number}`, 'PATCH', write],
      ['', 'POST', write],
    ] as const) {
      const response = await callIssues(f, PROJECT_KEY, path, {
        method,
        body,
        cookie: outsider,
      });
      expect(response.status).toBe(NOT_FOUND);
    }
    const ownTeam = await callIssues(f, PROJECT_KEY, `/${issue.number}`, {
      team: f.otherWs,
      cookie: outsider,
    });
    expect(ownTeam.status).toBe(NOT_FOUND);
  });
});

import type { IssueDetail, TeamStatus } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Database } from '@/infra/prisma/index.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { callProject, freshProject } from './support/dev-doc-fixture.ts';
import { callIssues, createIssue } from './support/issue-fixture.ts';
import {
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

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const PR_URL = 'https://github.com/org/web/pull/44';
const MORE_ISSUES = 5;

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

async function teamStatus(key: string, cookie = f.member.cookie) {
  return callIssues(f, key, '/team', { cookie });
}

async function readTeam(key: string): Promise<TeamStatus> {
  const response = await teamStatus(key);
  expect(response.status).toBe(OK);
  return (await response.json()) as TeamStatus;
}

function numbersOf(team: TeamStatus, userId: string): number[] {
  const row = team.members.find((member) => member.user.userId === userId);
  return row?.issues.map((issue) => issue.number) ?? [];
}

/** 이 요청이 tenant 클라이언트로 몇 번 조회하는지 센다(관계 include는 한 번으로 친다) */
async function countTenantQueries(run: () => Promise<unknown>) {
  const db = auth.app.get(Database);
  const original = db.tenant.bind(db);
  let count = 0;
  const spy = vi.spyOn(db, 'tenant').mockImplementation(
    (workspaceId) =>
      original(workspaceId).$extends({
        query: {
          $allModels: {
            $allOperations: ({ args, query }) => {
              count += 1;
              return query(args);
            },
          },
        },
      }),
  );
  try {
    await run();
  } finally {
    spy.mockRestore();
  }
  return count;
}

describe('팀 현황(E03 · I-7)', () => {
  it('팀원마다 진행 중 · 리뷰 중 이슈를, 담당 없는 이슈는 따로, 이슈 없는 팀원도 보인다', async () => {
    const key = await freshProject(f, 'T');
    const pair = await createIssue(f, key, {
      title: '채팅 API',
      status: 'in_progress',
      assigneeIds: [f.member.id, f.teammate.id],
    });
    const review = await createIssue(f, key, {
      title: '권한 가드',
      status: 'in_review',
      assigneeIds: [f.member.id],
    });
    const orphan = await createIssue(f, key, {
      title: '담당 없는 일',
      status: 'in_progress',
    });
    await createIssue(f, key, {
      title: '아직 할 일',
      status: 'todo',
      assigneeIds: [f.member.id],
    });
    const trashed = await createIssue(f, key, {
      title: '지운 일',
      status: 'in_progress',
      assigneeIds: [f.teammate.id],
    });
    const stale = await createIssue(f, key, {
      title: 'IA 편집기',
      status: 'in_progress',
      assigneeIds: [f.teammate.id],
    });
    await callProject(f, `${key}/trash`, f.member.cookie, {
      method: 'POST',
      body: { kind: 'issue', targetId: trashed.id },
    });
    await tenant().issue.update({
      where: { id: stale.id },
      data: { statusChangedAt: new Date(Date.now() - TWO_DAYS_MS) },
    });
    await tenant().statusUpdate.create({
      data: {
        workspaceId: f.workspaceId,
        issueId: pair.id,
        actorUserId: f.member.id,
        viaGrantId: randomUUID(),
        kind: 'progress',
        summary: '재연결 처리 중',
      },
    });
    await tenant().issueLink.create({
      data: {
        workspaceId: f.workspaceId,
        issueId: review.id,
        externalKind: 'github_pr',
        url: PR_URL,
        createdBy: f.member.id,
      },
    });

    const team = await readTeam(key);
    expect(numbersOf(team, f.member.id)).toEqual([pair.number, review.number]);
    expect(numbersOf(team, f.teammate.id)).toEqual([stale.number, pair.number]);
    expect(numbersOf(team, f.owner.id)).toEqual([]);
    expect(team.unassigned.map((issue) => issue.number)).toEqual([
      orphan.number,
    ]);

    const issues = team.members.flatMap((member) => member.issues);
    const find = (issue: IssueDetail) =>
      issues.find((item) => item.number === issue.number)!;
    expect(find(pair)).toMatchObject({
      lastUpdate: { kind: 'progress', summary: '재연결 처리 중' },
      lastUpdateViaAgent: true,
      stale: false,
    });
    expect(find(stale)).toMatchObject({ stale: true, lastUpdate: null });
    expect(find(review).pullRequests).toEqual([{ url: PR_URL, number: 44 }]);
  });

  it('조회 수는 이슈 수에 따라 늘지 않는다', async () => {
    const key = await freshProject(f, 'Q');
    const create = (title: string) =>
      createIssue(f, key, {
        title,
        status: 'in_progress',
        assigneeIds: [f.member.id],
      });
    await create('하나');
    const few = await countTenantQueries(() => readTeam(key));
    for (let i = 0; i < MORE_ISSUES; i += 1) {
      await create(`더 ${i}`);
    }
    const many = await countTenantQueries(() => readTeam(key));
    expect(many).toBe(few);
    expect((await readTeam(key)).members.flatMap((m) => m.issues)).toHaveLength(
      MORE_ISSUES + 1,
    );
  });

  it('다른 팀 사람은 볼 수 없다(404)', async () => {
    const key = await freshProject(f, 'X');
    expect((await teamStatus(key, f.otherTeamMember.cookie)).status).toBe(
      NOT_FOUND,
    );
  });
});

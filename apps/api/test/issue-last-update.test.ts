import { PrismaPg } from '@prisma/adapter-pg';
import type { IssueBoard, IssueList, TeamStatus } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { freshProject } from './support/dev-doc-fixture.ts';
import { callIssues, createIssue, readIssue } from './support/issue-fixture.ts';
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

const STATUS_UPDATE_TABLE = /\bstatus_update\b/;
const MINUTE_MS = 60_000;

let testDb: TestDatabase;
let auth: AuthApp;
let f: QaCaseFixture;
/** status_update를 읽은 질의가 DB에서 받은 행 수의 합 */
let updateRows = 0;

/** 앱이 DB에서 실제로 받은 행을 센다(Prisma가 메모리에서 자르기 전) */
function countUpdateRows() {
  const connect = Object.getOwnPropertyDescriptor(PrismaPg.prototype, 'connect')
    ?.value as (this: PrismaPg) => ReturnType<PrismaPg['connect']>;
  vi.spyOn(PrismaPg.prototype, 'connect').mockImplementation(async function (
    this: PrismaPg,
  ) {
    const adapter = await connect.call(this);
    const queryRaw = adapter.queryRaw.bind(adapter);
    adapter.queryRaw = async (query) => {
      const result = await queryRaw(query);
      if (STATUS_UPDATE_TABLE.test(query.sql)) {
        updateRows += result.rows.length;
      }
      return result;
    };
    return adapter;
  });
}

beforeAll(async () => {
  countUpdateRows();
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  f = await startQaCaseFixture(testDb, auth);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
  vi.restoreAllMocks();
});

/** 진행 중 이슈 issues개에 기록을 updates개씩. 마지막 기록 글은 `<번호>-<updates>` */
async function seed(key: string, issues: number, updates: number) {
  for (let index = 0; index < issues; index += 1) {
    const { id, number } = await createIssue(f, key, {
      title: `이슈 ${index}`,
      status: 'in_progress',
      assigneeIds: [f.member.id],
    });
    await testDb.db.tenant(f.workspaceId).statusUpdate.createMany({
      data: Array.from({ length: updates }, (_, at) => ({
        workspaceId: f.workspaceId,
        issueId: id,
        actorUserId: f.member.id,
        kind: 'progress' as const,
        summary: `${number}-${at + 1}`,
        createdAt: new Date(Date.now() - (updates - at) * MINUTE_MS),
      })),
    });
  }
}

async function read<T>(key: string, path: string) {
  updateRows = 0;
  const response = await callIssues(f, key, path);
  expect(response.status).toBe(OK);
  return { body: (await response.json()) as T, rows: updateRows };
}

describe('마지막 기록만 읽기(W12-fix1, 결정 7-1)', () => {
  it.each([
    { issues: 2, updates: 3 },
    { issues: 5, updates: 12 },
  ])(
    '이슈 $issues개 · 기록 $updates개씩: 목록 · 보드 · 팀 현황이 받는 기록은 이슈 수만큼',
    async ({ issues, updates }) => {
      const key = await freshProject(f, `R${issues}`);
      await seed(key, issues, updates);
      const lasts = Array.from(
        { length: issues },
        (_, index) => `${index + 1}-${updates}`,
      );

      const list = await read<IssueList>(key, '?sort=number');
      const board = await read<IssueBoard>(key, '/board');
      const team = await read<TeamStatus>(key, '/team');
      expect([list.rows, board.rows, team.rows]).toEqual([
        issues,
        issues,
        issues,
      ]);
      const summaries = [
        list.body.items,
        board.body.columns.flatMap((column) => column.issues),
        team.body.members.flatMap((member) => member.issues),
      ].map((found) =>
        found.map(({ lastUpdate }) => lastUpdate?.summary).sort(),
      );
      expect(summaries).toEqual([lasts, lasts, lasts]);
      expect((await readIssue(f, key, 1)).lastUpdate).toMatchObject({
        summary: `1-${updates}`,
        actor: { userId: f.member.id },
      });
    },
  );
});

import { AgentScope, ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const CREATED = 201;
const PROJECT_KEY = 'ATLAS';
const TITLE = '팀원이 쓴 제목';
const BODY = '팀원이 쓴 본문';

interface IssueResult {
  id: string;
  version: number;
  bodyMd?: string;
}

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let writeOnly: string;
let readWrite: string;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  team = await createTeam({ testDb, auth }, 'Write Only Team');
  member = await createMember({ testDb, auth }, team, 'member');
  const tokenWith = async (scopes: AgentScope[]) =>
    (await createPat(auth, team, member.cookie, { name: 'PAT', scopes })).token;
  writeOnly = await tokenWith(['issue:write']);
  readWrite = await tokenWith(['read', 'issue:write']);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

async function createTeammateIssue(): Promise<number> {
  const res = await restRequest(
    auth,
    `/workspaces/${team.slug}/projects/${PROJECT_KEY}/issues`,
    member.cookie,
    { method: 'POST', body: JSON.stringify({ title: TITLE, bodyMd: BODY }) },
  );
  expect(res.status).toBe(CREATED);
  return ((await res.json()) as { number: number }).number;
}

function expectNoContent(body: unknown): void {
  const text = JSON.stringify(body);
  expect(text).not.toContain(TITLE);
  expect(text).not.toContain(BODY);
}

describe('read 스코프가 없는 토큰의 이슈 쓰기 응답', () => {
  it('버전이 어긋나면 내용 없이 다시 시도할 version만 준다', async () => {
    const number = await createTeammateIssue();
    const args = { projectKey: PROJECT_KEY, number, priority: 'high' };

    const conflict = await callMcpTool<{
      code: string;
      details: { current: IssueResult };
    }>(auth, writeOnly, 'update_issue', { ...args, version: 99 });
    expect(conflict.isError).toBe(true);
    expect(conflict.body.code).toBe(ErrorCode.IssueVersionConflict);
    expectNoContent(conflict.body);

    const { version } = conflict.body.details.current;
    const updated = await callMcpTool<IssueResult>(
      auth,
      writeOnly,
      'update_issue',
      { ...args, version },
    );
    expect(updated.isError).toBe(false);
    expect(updated.body.version).toBeGreaterThan(version);
    expectNoContent(updated.body);
  });

  it('진행 기록을 남겨도 이슈 내용은 주지 않는다', async () => {
    const number = await createTeammateIssue();
    const posted = await callMcpTool<{
      update: { summary: string };
      issue: { status: string };
    }>(auth, writeOnly, 'post_status_update', {
      projectKey: PROJECT_KEY,
      number,
      kind: 'start',
      summary: '작업 시작',
    });
    expect(posted.isError).toBe(false);
    expect(posted.body.update.summary).toBe('작업 시작');
    expect(posted.body.issue.status).toBe('in_progress');
    expectNoContent(posted.body);
  });

  it('read 스코프가 있으면 전과 같이 전체를 준다', async () => {
    const number = await createTeammateIssue();
    const args = { projectKey: PROJECT_KEY, number, priority: 'high' };
    const conflict = await callMcpTool<{ details: { current: IssueResult } }>(
      auth,
      readWrite,
      'update_issue',
      { ...args, version: 99 },
    );
    expect(conflict.body.details.current.bodyMd).toBe(BODY);
    const updated = await callMcpTool<IssueResult>(
      auth,
      readWrite,
      'update_issue',
      { ...args, version: conflict.body.details.current.version },
    );
    expect(updated.body.bodyMd).toBe(BODY);
  });
});

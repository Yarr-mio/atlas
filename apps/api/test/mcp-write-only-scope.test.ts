import { AgentScope, DevDocCategory, ErrorCode } from '@polaris/schema';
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
import { seedPlanningFixture } from './support/mcp-planning-seed.ts';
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
/** seedPlanningFixture가 PRD 작성자 칸에 넣는 글 */
const PRD_AUTHOR = '테스터';

interface IssueResult {
  id: string;
  version: number;
  bodyMd?: string;
}

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let tokenWith: (scopes: AgentScope[]) => Promise<string>;
let writeOnly: string;
let readWrite: string;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  team = await createTeam({ testDb, auth }, 'Write Only Team');
  member = await createMember({ testDb, auth }, team, 'member');
  tokenWith = async (scopes) =>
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

describe('read 스코프가 없는 토큰의 문서 쓰기 응답', () => {
  it('기획 문서 제안에 고치기 전 글을 싣지 않는다', async () => {
    await seedPlanningFixture(testDb, team, member);
    const propose = async (scopes: AgentScope[]) =>
      callMcpTool<{ proposal: { id: string; status: string } }>(
        auth,
        await tokenWith(scopes),
        'edit_prd',
        {
          projectKey: PROJECT_KEY,
          intent: '작성자 수정',
          ops: [{ op: 'set_info', field: 'author', value: '새 작성자' }],
        },
      );

    const receipt = await propose(['propose']);
    expect(receipt.isError, JSON.stringify(receipt.body)).toBe(false);
    expect(receipt.body.proposal.id).toBeTruthy();
    expect(receipt.body.proposal.status).toBe('open');
    expect(JSON.stringify(receipt.body)).not.toContain(PRD_AUTHOR);

    const full = await propose(['read', 'propose']);
    expect(JSON.stringify(full.body)).toContain(PRD_AUTHOR);
  });

  it('개발 문서를 고치면 방금 쓴 절만 준다', async () => {
    const [writer, reader] = await Promise.all([
      tokenWith(['write']),
      tokenWith(['read', 'write']),
    ]);
    const created = await callMcpTool<{ devDoc: { id: string } }>(
      auth,
      reader,
      'create_dev_doc',
      {
        projectKey: PROJECT_KEY,
        title: '쓰기 전용 토큰',
        branchName: 'feat/write-only-scope',
        category: DevDocCategory.enum.design,
        markdown: `## ${TITLE}\n${BODY}\n\n## 할 일\n처음\n`,
      },
    );
    const edit = (token: string) =>
      callMcpTool<{ sections: { title: string }[] }>(
        auth,
        token,
        'edit_dev_doc',
        {
          projectKey: PROJECT_KEY,
          devDocId: created.body.devDoc.id,
          op: 'replace_section',
          sectionTitle: '할 일',
          content: '바꿈',
        },
      );

    const receipt = await edit(writer);
    expect(receipt.isError, JSON.stringify(receipt.body)).toBe(false);
    expect(receipt.body.sections.map(({ title }) => title)).toEqual(['할 일']);
    expectNoContent(receipt.body);

    const full = await edit(reader);
    expect(full.body.sections.map(({ title }) => title)).toContain(TITLE);
  });
});

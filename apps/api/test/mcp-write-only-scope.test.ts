import { randomUUID } from 'node:crypto';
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

/** 제목과 첫 절에 팀원이 쓴 글이 있는 개발 문서 */
async function createTeammateDoc(): Promise<string> {
  const created = await callMcpTool<{ devDoc: { id: string } }>(
    auth,
    await tokenWith(['write']),
    'create_dev_doc',
    {
      projectKey: PROJECT_KEY,
      title: TITLE,
      branchName: `feat/write-only-${randomUUID()}`,
      category: DevDocCategory.enum.design,
      markdown: `## ${TITLE}\n${BODY}\n\n## 할 일\n처음\n`,
    },
  );
  expect(created.isError, JSON.stringify(created.body)).toBe(false);
  return created.body.devDoc.id;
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
      links: [await createTeammateDoc()],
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

  it('개발 문서를 고치면 방금 쓴 절의 위치와 잠금 값만 준다', async () => {
    const devDocId = await createTeammateDoc();
    const edit = async (scopes: AgentScope[], args: Record<string, unknown>) =>
      callMcpTool<{
        code?: string;
        details?: { current: { rev: string } };
        sections: { title?: string; sectionHash?: string }[];
      }>(auth, await tokenWith(scopes), 'edit_dev_doc', {
        projectKey: PROJECT_KEY,
        devDocId,
        ...args,
      });
    const replace = {
      op: 'replace_section',
      sectionTitle: '할 일',
      content: BODY,
    };

    const receipt = await edit(['write'], { ...replace, content: '바꿈' });
    expect(receipt.isError, JSON.stringify(receipt.body)).toBe(false);
    expect(receipt.body.sections).toHaveLength(1);
    expect(receipt.body.sections[0]!.sectionHash).toBeTruthy();
    expectNoContent(receipt.body);

    // 절 전체를 잠그고 앞부분만 고치면, 뒤에 있던 글이 새 절의 제목이 될 수 있다
    await edit(['write'], replace);
    const conflict = await edit(['write'], { ...replace, baseRev: 'stale' });
    expect(conflict.body.code).toBe(ErrorCode.DocumentRevConflict);
    const split = await edit(['write'], {
      op: 'str_replace',
      baseRev: conflict.body.details!.current.rev,
      sectionTitle: '할 일',
      oldStr: '## 할 일\n',
      newStr: '## 할 일\n## ',
    });
    expect(split.isError, JSON.stringify(split.body)).toBe(false);
    expectNoContent(split.body);

    const full = await edit(['read', 'write'], replace);
    expect(full.body.sections.map(({ title }) => title)).toContain(TITLE);
  });

  it('QA 버그 초안에 연결한 문서의 이름을 싣지 않는다', async () => {
    const devDocId = await createTeammateDoc();
    const draft = async (scopes: AgentScope[]) =>
      callMcpTool<{ report: { id: string; key: string; status: string } }>(
        auth,
        await tokenWith(scopes),
        'create_qa_bug_report_draft',
        {
          projectKey: PROJECT_KEY,
          kind: 'bug',
          title: '버그',
          links: [{ kind: 'dev_doc', devDocId }],
        },
      );

    const receipt = await draft(['qa:write']);
    expect(receipt.isError, JSON.stringify(receipt.body)).toBe(false);
    expect(receipt.body.report).toMatchObject({ status: 'drafting' });
    expect(receipt.body.report.key).toMatch(/^BUG-/);
    expectNoContent(receipt.body);

    const full = await draft(['read', 'qa:write']);
    expect(JSON.stringify(full.body)).toContain(TITLE);
  });
});

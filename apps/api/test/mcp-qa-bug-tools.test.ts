import type {
  QaBugDetail,
  QaBugReport,
  QaCase,
  QaTcWorkbook,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MCP_MAX_CHUNK_CHARS } from '@/mcp/core/chunking.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  mcpCall,
  parseMcpJson,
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
const TOTAL_CREATED_BUGS = 3;
const LONG_COMMENT_COUNT = 15;
const LONG_COMMENT_LEN = 3_500;
const RESPONSE_OVERHEAD_BUDGET = 5_000;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let peer: UserFixture;
let readToken: string;
let qaWriteToken: string;
let otherProjectToken: string;
let peerReadToken: string;
let qaCaseId: string;
let sheetId: string;
let rowId: string;
let bugId: string;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-10 QA Bug MCP');
  member = await createMember(ctx, team, 'member');
  peer = await createMember(ctx, team, 'member');
  const [readPat, qaWritePat, otherPat, peerPat] = await Promise.all([
    createPat(auth, team, member.cookie, { name: 'Reader', scopes: ['read'] }),
    createPat(auth, team, member.cookie, {
      name: 'QA Writer',
      scopes: ['read', 'qa:write'],
    }),
    createPat(auth, team, member.cookie, {
      name: 'WEB Only',
      scopes: ['read', 'qa:write'],
      projectIds: [team.projectOtherId],
    }),
    createPat(auth, team, peer.cookie, { name: 'Peer', scopes: ['read'] }),
  ]);
  readToken = readPat.token;
  qaWriteToken = qaWritePat.token;
  otherProjectToken = otherPat.token;
  peerReadToken = peerPat.token;

  const caseRes = await restRequest(
    auth,
    `/workspaces/${team.slug}/projects/ATLAS/qa-cases`,
    member.cookie,
    {
      method: 'POST',
      body: JSON.stringify({ name: '결제 QA', assigneeIds: [member.id] }),
    },
  );
  expect(caseRes.status).toBe(CREATED);
  qaCaseId = ((await caseRes.json()) as QaCase).id;

  const wbRes = await restRequest(
    auth,
    `/workspaces/${team.slug}/projects/ATLAS/qa-cases/${qaCaseId}/tc-workbook`,
    member.cookie,
    { method: 'POST' },
  );
  expect(wbRes.status).toBe(CREATED);
  const wb = (await wbRes.json()) as QaTcWorkbook;
  sheetId = wb.content.sheets[0]!.id;
  rowId = wb.content.sheets[0]!.rows[0]!.id;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

/** 입력 스키마가 거절한 초안 요청에서 에이전트가 받는 오류 글 */
async function rejectedDraft(args: Record<string, unknown>): Promise<string> {
  const response = await mcpCall(
    auth,
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'create_qa_bug_report_draft',
        arguments: { projectKey: 'ATLAS', ...args },
      },
    },
    { authorization: `Bearer ${qaWriteToken}` },
  );
  const { result } = (await parseMcpJson(response)) as {
    result?: { isError?: boolean; content?: { text?: string }[] };
  };
  expect(result?.isError).toBe(true);
  return result?.content?.[0]?.text ?? '';
}

describe('W14-10 QA 버그 리포트 MCP 도구 통합 테스트', () => {
  it('#48 버그 · 개선 제안 · strict null 호환 초안(drafting) 생성', async () => {
    const createDraft = (args: Record<string, unknown>) =>
      call<{ report: QaBugReport }>(
        qaWriteToken,
        'create_qa_bug_report_draft',
        {
          projectKey: 'ATLAS',
          ...args,
        },
      );
    const bugRes = await createDraft({
      kind: 'bug',
      title: '결제 버튼 두 번 클릭 시 중복 요청',
      featureArea: '결제',
      severity: 'critical',
      qaCaseId,
      reproSteps: '1. 결제 클릭\n2. 빠르게 다시 클릭',
      links: [{ kind: 'tc', qaCaseId, sheetId, rowId }],
    });
    expect(bugRes.isError, JSON.stringify(bugRes.body)).toBe(false);
    expect(bugRes.body.report).toMatchObject({
      key: 'BUG-1',
      kind: 'bug',
      status: 'drafting',
      severity: 'critical',
      qaCaseId,
    });
    expect(bugRes.body.report.links).toHaveLength(1);
    bugId = bugRes.body.report.id;

    const impRes = await createDraft({
      kind: 'improvement',
      title: '로딩 개선',
      wantedChange: '스피너',
    });
    expect(impRes.body.report).toMatchObject({
      key: 'BUG-2',
      status: 'drafting',
      severity: 'improvement',
    });
    const strictNull = await createDraft({
      kind: 'bug',
      title: 'strict null',
      currentUi: null,
    });
    expect(strictNull.isError, JSON.stringify(strictNull.body)).toBe(false);
    expect(strictNull.body.report).toMatchObject({
      key: 'BUG-3',
      kind: 'bug',
      status: 'drafting',
    });
  });

  it('intent=submit · 장애 종류 · 스코프 부족 · 타 프로젝트 접근을 모두 차단한다', async () => {
    const submitText = await rejectedDraft({
      kind: 'bug',
      title: '우회 등록 시도',
      intent: 'submit',
    });
    expect(submitText).toContain('intent');
    const incidentText = await rejectedDraft({
      kind: 'incident',
      title: 'API 502',
    });
    expect(incidentText).toContain('장애 리포트 메뉴');

    const noScope = await call<{ code: string }>(
      readToken,
      'create_qa_bug_report_draft',
      { projectKey: 'ATLAS', kind: 'bug', title: '권한 없음' },
    );
    expect(noScope.isError).toBe(true);
    expect(noScope.body.code).toBe('agent.scope_insufficient');

    for (const [tool, args] of [
      ['list_qa_bug_reports', { projectKey: 'ATLAS' }],
      ['get_qa_bug_report', { projectKey: 'ATLAS', bugKey: 'BUG-1' }],
      [
        'create_qa_bug_report_draft',
        { projectKey: 'ATLAS', kind: 'bug', title: '타 프로젝트' },
      ],
    ] as const) {
      const denied = await call<{ code: string }>(
        otherProjectToken,
        tool,
        args,
      );
      expect(denied.isError).toBe(true);
      expect(denied.body.code).toBe('agent.project_forbidden');
    }
  });

  it('#46 #47 목록 필터 · DB 페이지네이션 · 초안 숨김 · 상세 활동 기록 크기 분할을 검증한다', async () => {
    const byCase = await call<{ items: QaBugReport[] }>(
      readToken,
      'list_qa_bug_reports',
      { projectKey: 'ATLAS', qaCaseId, tcRowId: rowId, status: 'drafting' },
    );
    expect(byCase.body.items.map((item) => item.id)).toEqual([bugId]);

    const openOnly = await call<{ items: QaBugReport[] }>(
      readToken,
      'list_qa_bug_reports',
      { projectKey: 'ATLAS', filter: 'open' },
    );
    expect(openOnly.body.items).toHaveLength(0);

    const peerList = await call<{ items: QaBugReport[] }>(
      peerReadToken,
      'list_qa_bug_reports',
      { projectKey: 'ATLAS', filter: 'all' },
    );
    expect(peerList.body.items).toHaveLength(0);

    const paged = await call<{
      total: number;
      returned: number;
      hasMore: boolean;
      nextOffset: number | null;
    }>(readToken, 'list_qa_bug_reports', {
      projectKey: 'ATLAS',
      offset: 0,
      limit: 1,
    });
    expect(paged.body).toMatchObject({
      total: TOTAL_CREATED_BUGS,
      returned: 1,
      hasMore: true,
      nextOffset: 1,
    });

    for (const lookup of [{ bugId }, { seq: 1 }, { bugKey: 'BUG-1' }]) {
      const detail = await call<{ report: QaBugDetail }>(
        readToken,
        'get_qa_bug_report',
        { projectKey: 'ATLAS', ...lookup },
      );
      expect(detail.isError, JSON.stringify(detail.body)).toBe(false);
      expect(detail.body.report.id).toBe(bugId);
    }

    await testDb.db.tenant(team.id).qaBugActivity.createMany({
      data: Array.from({ length: LONG_COMMENT_COUNT }, (_, idx) => ({
        workspaceId: team.id,
        bugReportId: bugId,
        actorId: member.id,
        body: `긴 댓글 ${idx} ${'가'.repeat(LONG_COMMENT_LEN)}`,
      })),
    });
    const bigDetail = await call<{
      report: QaBugDetail;
      activitiesPage: {
        total: number;
        hasMore: boolean;
        nextOffset: number | null;
        truncatedBySize: boolean;
      };
    }>(readToken, 'get_qa_bug_report', { projectKey: 'ATLAS', bugId });
    expect(bigDetail.isError).toBe(false);
    expect(JSON.stringify(bigDetail.body).length).toBeLessThanOrEqual(
      MCP_MAX_CHUNK_CHARS + RESPONSE_OVERHEAD_BUDGET,
    );
    expect(bigDetail.body.activitiesPage).toMatchObject({
      total: LONG_COMMENT_COUNT,
      hasMore: true,
      truncatedBySize: true,
    });
    const nextDetail = await call<{ report: QaBugDetail }>(
      readToken,
      'get_qa_bug_report',
      {
        projectKey: 'ATLAS',
        bugId,
        activityOffset: bigDetail.body.activitiesPage.nextOffset!,
      },
    );
    expect(nextDetail.isError).toBe(false);
    expect(nextDetail.body.report.activities.length).toBeGreaterThan(0);
  });
});

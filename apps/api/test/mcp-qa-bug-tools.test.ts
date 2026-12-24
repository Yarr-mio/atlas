import type {
  QaBugDetail,
  QaBugReport,
  QaCase,
  QaTcWorkbook,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
    createPat(auth, team, peer.cookie, {
      name: 'Peer Reader',
      scopes: ['read'],
    }),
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

describe('W14-10 QA 버그 리포트 MCP 도구 통합 테스트', () => {
  it('버그 · 개선 제안 · 장애 3종 초안(drafting)을 생성하고 TC 링크와 심각도 규칙을 반영한다', async () => {
    const bugRes = await call<{ report: QaBugReport }>(
      qaWriteToken,
      'create_qa_bug_report_draft',
      {
        projectKey: 'ATLAS',
        kind: 'bug',
        title: '결제 버튼 두 번 클릭 시 중복 요청',
        featureArea: '결제',
        severity: 'critical',
        qaCaseId,
        reproSteps: '1. 결제 클릭\n2. 빠르게 다시 클릭',
        links: [{ kind: 'tc', qaCaseId, sheetId, rowId }],
      },
    );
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

    const impRes = await call<{ report: QaBugReport }>(
      qaWriteToken,
      'create_qa_bug_report_draft',
      {
        projectKey: 'ATLAS',
        kind: 'improvement',
        title: '결제 버튼 로딩 표시 개선',
        wantedChange: '요청 중 스피너 표시',
      },
    );
    expect(impRes.isError, JSON.stringify(impRes.body)).toBe(false);
    expect(impRes.body.report).toMatchObject({
      key: 'BUG-2',
      status: 'drafting',
      severity: 'improvement',
    });

    const incRes = await call<{ report: QaBugReport }>(
      qaWriteToken,
      'create_qa_bug_report_draft',
      {
        projectKey: 'ATLAS',
        kind: 'incident',
        title: '결제 API 502 발생',
        symptom: '전체 결제 요청 실패',
      },
    );
    expect(incRes.isError, JSON.stringify(incRes.body)).toBe(false);
    expect(incRes.body.report).toMatchObject({
      key: 'BUG-3',
      kind: 'incident',
      status: 'drafting',
    });
  });

  it('intent=submit · 종류 불일치 · 스코프 부족 · 타 프로젝트 접근을 모두 차단한다', async () => {
    const rawSubmit = await mcpCall(
      auth,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'create_qa_bug_report_draft',
          arguments: {
            projectKey: 'ATLAS',
            kind: 'bug',
            title: '우회 등록 시도',
            intent: 'submit',
          },
        },
      },
      { authorization: `Bearer ${qaWriteToken}` },
    );
    const env = (await parseMcpJson(rawSubmit)) as {
      result?: { isError?: boolean; content?: { text?: string }[] };
    };
    expect(env.result?.isError).toBe(true);
    expect(env.result?.content?.[0]?.text).toContain('intent');

    const noScope = await call<{ code: string }>(
      readToken,
      'create_qa_bug_report_draft',
      { projectKey: 'ATLAS', kind: 'bug', title: '권한 없음' },
    );
    expect(noScope.isError).toBe(true);
    expect(noScope.body.code).toBe('agent.scope_insufficient');

    const forbiddenList = await call<{ code: string }>(
      otherProjectToken,
      'list_qa_bug_reports',
      { projectKey: 'ATLAS' },
    );
    expect(forbiddenList.isError).toBe(true);
    expect(forbiddenList.body.code).toBe('agent.project_forbidden');

    const forbiddenGet = await call<{ code: string }>(
      otherProjectToken,
      'get_qa_bug_report',
      { projectKey: 'ATLAS', bugKey: 'BUG-1' },
    );
    expect(forbiddenGet.isError).toBe(true);
    expect(forbiddenGet.body.code).toBe('agent.project_forbidden');

    const forbiddenCreate = await call<{ code: string }>(
      otherProjectToken,
      'create_qa_bug_report_draft',
      { projectKey: 'ATLAS', kind: 'bug', title: '타 프로젝트' },
    );
    expect(forbiddenCreate.isError).toBe(true);
    expect(forbiddenCreate.body.code).toBe('agent.project_forbidden');
  });

  it('목록 필터(qaCaseId · tcRowId · drafting · open) · 작성자 외 초안 숨김 · 상세 조회를 검증한다', async () => {
    const byCase = await call<{ items: QaBugReport[]; total: number }>(
      readToken,
      'list_qa_bug_reports',
      { projectKey: 'ATLAS', qaCaseId, tcRowId: rowId, status: 'drafting' },
    );
    expect(byCase.isError, JSON.stringify(byCase.body)).toBe(false);
    expect(byCase.body.items.map((item) => item.id)).toEqual([bugId]);

    const openOnly = await call<{ items: QaBugReport[] }>(
      readToken,
      'list_qa_bug_reports',
      { projectKey: 'ATLAS', filter: 'open' },
    );
    expect(openOnly.isError).toBe(false);
    expect(openOnly.body.items).toHaveLength(0);

    const peerList = await call<{ items: QaBugReport[] }>(
      peerReadToken,
      'list_qa_bug_reports',
      { projectKey: 'ATLAS', filter: 'all' },
    );
    expect(peerList.isError).toBe(false);
    expect(peerList.body.items).toHaveLength(0);

    for (const lookup of [{ bugId }, { seq: 1 }, { bugKey: 'BUG-1' }]) {
      const detail = await call<{ report: QaBugDetail }>(
        readToken,
        'get_qa_bug_report',
        { projectKey: 'ATLAS', ...lookup },
      );
      expect(detail.isError, JSON.stringify(detail.body)).toBe(false);
      expect(detail.body.report.id).toBe(bugId);
      expect(detail.body.report.links).toHaveLength(1);
      expect(Array.isArray(detail.body.report.activities)).toBe(true);
    }
  });
});

import { randomUUID } from 'node:crypto';
import type { QaCase, QaTcWorkbook } from '@polaris/schema';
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

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let readToken: string;
let qaWriteToken: string;
let qaWriteGrantId: string;
let otherProjectToken: string;
let qaCaseId: string;
let initialWorkbook: QaTcWorkbook;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-06 QA Team');
  member = await createMember(ctx, team, 'member');
  const [readPat, qaWritePat, otherPat] = await Promise.all([
    createPat(auth, team, member.cookie, {
      name: 'W14-06 Reader',
      scopes: ['read'],
    }),
    createPat(auth, team, member.cookie, {
      name: 'W14-06 QA Writer',
      scopes: ['read', 'qa:write'],
    }),
    createPat(auth, team, member.cookie, {
      name: 'W14-06 WEB Only',
      scopes: ['read', 'qa:write'],
      projectIds: [team.projectOtherId],
    }),
  ]);
  readToken = readPat.token;
  qaWriteToken = qaWritePat.token;
  qaWriteGrantId = qaWritePat.grant.id;
  otherProjectToken = otherPat.token;

  const caseRes = await restRequest(
    auth,
    `/workspaces/${team.slug}/projects/ATLAS/qa-cases`,
    member.cookie,
    {
      method: 'POST',
      body: JSON.stringify({
        name: '결제 플로우 QA',
        assigneeIds: [member.id],
        build: '0.9.0',
      }),
    },
  );
  expect(caseRes.status).toBe(CREATED);
  qaCaseId = ((await caseRes.json()) as QaCase).id;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-06 QA MCP 도구 통합 테스트', () => {
  it('list_qa_cases · get_qa_case(워크북 생성 전/후) · 프로젝트 제한을 검증한다', async () => {
    const listRes = await call<{ items: QaCase[] }>(
      readToken,
      'list_qa_cases',
      {
        projectKey: 'ATLAS',
      },
    );
    expect(listRes.isError, JSON.stringify(listRes.body)).toBe(false);
    expect(listRes.body.items.map((item) => item.id)).toEqual([qaCaseId]);

    const beforeWb = await call<{ qaCase: QaCase; workbook: unknown }>(
      readToken,
      'get_qa_case',
      { projectKey: 'ATLAS', qaKey: 'QA-1' },
    );
    expect(beforeWb.isError).toBe(false);
    expect(beforeWb.body.qaCase.id).toBe(qaCaseId);
    expect(beforeWb.body.workbook).toBeNull();

    const wbRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/qa-cases/${qaCaseId}/tc-workbook`,
      member.cookie,
      { method: 'POST' },
    );
    expect(wbRes.status).toBe(CREATED);
    initialWorkbook = (await wbRes.json()) as QaTcWorkbook;

    const afterWb = await call<{
      workbook: { version: number; sheetCount: number } | null;
    }>(readToken, 'get_qa_case', { projectKey: 'ATLAS', qaCaseId });
    expect(afterWb.isError).toBe(false);
    expect(afterWb.body.workbook).toMatchObject({ version: 1, sheetCount: 1 });

    const forbidden = await call<{ code: string }>(
      otherProjectToken,
      'list_qa_cases',
      { projectKey: 'ATLAS' },
    );
    expect(forbidden.isError).toBe(true);
    expect(forbidden.body.code).toBe('agent.project_forbidden');
  });

  it('read_qa_tc로 시트·열·행을 분할 조회한다', async () => {
    const res = await call<{
      version: number;
      sheet: {
        totalRows: number;
        returnedRows: number;
        hasMore: boolean;
        nextOffset: number | null;
      };
    }>(readToken, 'read_qa_tc', {
      projectKey: 'ATLAS',
      qaCaseId,
      offset: 0,
      limit: 2,
    });
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
    expect(res.body.version).toBe(1);
    expect(res.body.sheet.returnedRows).toBe(2);
    expect(res.body.sheet.totalRows).toBeGreaterThan(2);
    expect(res.body.sheet.hasMore).toBe(true);
    expect(res.body.sheet.nextOffset).toBe(2);
  });

  it('edit_qa_tc 권한 검증 · 새 시트 초안 저장 · 멱등 재시도 · 기존 시트 거절을 확인한다', async () => {
    const sheetId = randomUUID();
    const colId = randomUUID();
    const rowId = randomUUID();
    const requestId = randomUUID();
    const operations = [
      {
        type: 'add_sheet',
        sheetId,
        name: 'AI 초안 시트',
        columns: [{ id: colId, label: 'A', title: '테스트 항목' }],
        rows: [{ id: rowId, name: 'TC-1' }],
      },
      {
        type: 'set_cell',
        sheetId,
        rowId,
        columnId: colId,
        value: '결제 승인 확인',
      },
    ];

    const denied = await call<{ code: string }>(readToken, 'edit_qa_tc', {
      projectKey: 'ATLAS',
      qaCaseId,
      requestId,
      operations,
    });
    expect(denied.isError).toBe(true);
    expect(denied.body.code).toBe('agent.scope_insufficient');

    const saved = await call<{ version: number; requestId: string }>(
      qaWriteToken,
      'edit_qa_tc',
      { projectKey: 'ATLAS', qaCaseId, requestId, operations },
    );
    expect(saved.isError, JSON.stringify(saved.body)).toBe(false);
    expect(saved.body.version).toBe(2);

    const replay = await call<{ version: number }>(qaWriteToken, 'edit_qa_tc', {
      projectKey: 'ATLAS',
      qaCaseId,
      requestId,
      operations,
    });
    expect(replay.isError).toBe(false);
    expect(replay.body.version).toBe(2);

    const readAfter = await call<{
      updatedActorKind: string;
      updatedViaGrantId: string | null;
      sheets: { id: string; name: string }[];
    }>(readToken, 'read_qa_tc', { projectKey: 'ATLAS', qaCaseId, sheetId });
    expect(readAfter.isError).toBe(false);
    expect(readAfter.body.updatedActorKind).toBe('agent');
    expect(readAfter.body.updatedViaGrantId).toBe(qaWriteGrantId);
    expect(readAfter.body.sheets.some((s) => s.id === sheetId)).toBe(true);

    const existingSheet = initialWorkbook.content.sheets[0]!;
    const rejectExisting = await call<{ code: string }>(
      qaWriteToken,
      'edit_qa_tc',
      {
        projectKey: 'ATLAS',
        qaCaseId,
        operations: [
          {
            type: 'set_cell',
            sheetId: existingSheet.id,
            rowId: existingSheet.rows[0]!.id,
            columnId: existingSheet.columns[0]!.id,
            value: '기존 시트 덮어쓰기',
          },
        ],
      },
    );
    expect(rejectExisting.isError).toBe(true);
  });

  it('update_qa_case로 보조 정보를 수정하고 done 완료 처리는 차단한다', async () => {
    const blocked = await call<{ code: string }>(
      qaWriteToken,
      'update_qa_case',
      { projectKey: 'ATLAS', qaCaseId, status: 'done' },
    );
    expect(blocked.isError).toBe(true);
    expect(blocked.body.code).toBe('agent.action_forbidden');

    const updated = await call<{ qaCase: QaCase }>(
      qaWriteToken,
      'update_qa_case',
      {
        projectKey: 'ATLAS',
        qaCaseId,
        build: '1.0.1',
        refs: ['ATLAS-9'],
        status: 'in_progress',
      },
    );
    expect(updated.isError, JSON.stringify(updated.body)).toBe(false);
    expect(updated.body.qaCase.build).toBe('1.0.1');
    expect(updated.body.qaCase.refs).toEqual(['ATLAS-9']);
    expect(updated.body.qaCase.status).toBe('in_progress');
  });
});

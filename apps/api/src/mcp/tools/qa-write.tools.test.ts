import { randomUUID } from 'node:crypto';
import { AgentScope } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { QaWriteTools } from '@/mcp/tools/qa-write.tools.ts';
import type { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import type { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';

const CASE_ID = randomUUID();
const SHEET_ID = randomUUID();
const COL_ID = randomUUID();
const ROW_ID = randomUUID();

const QA_SCOPES = [AgentScope.enum.read, AgentScope.enum['qa:write']];

function makePrincipal(scopes: AgentScope[] = QA_SCOPES): McpPrincipal {
  return {
    actor: {
      workspaceId: 'ws-1',
      slug: 'polaris',
      name: 'Polaris',
      userId: 'user-1',
      role: 'member',
    },
    userName: '테스터',
    userEmail: 'test@example.com',
    grantId: 'grant-qa-1',
    connectionId: 'grant-qa-1',
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(scopes),
    projectIds: new Set(),
  };
}

function makeGuard(): McpToolGuard {
  return {
    checkWrite: vi.fn().mockResolvedValue(null),
    resolveProject: vi.fn().mockResolvedValue({
      ok: true,
      project: { id: 'p1', key: 'ATLAS' },
    }),
    run: (fn: () => Promise<unknown>) => fn(),
  } as unknown as McpToolGuard;
}

describe('QaWriteTools', () => {
  it('edit_qa_tc는 qa:write 권한 확인 후 grantId와 requestId를 saveAgentDraft에 전달한다', async () => {
    const saveAgentDraft = vi.fn().mockResolvedValue({ version: 2 });
    const checkWrite = vi.fn().mockResolvedValue(null);
    const guard = {
      checkWrite,
      resolveProject: vi.fn().mockResolvedValue({
        ok: true,
        project: { id: 'p1', key: 'ATLAS' },
      }),
      run: (fn: () => Promise<unknown>) => fn(),
    } as unknown as McpToolGuard;
    const tools = new QaWriteTools(
      guard,
      {} as QaCaseService,
      { saveAgentDraft } as unknown as QaTcService,
    );
    expect(tools.definitions().map((d) => d.name)).toEqual([
      'edit_qa_tc',
      'update_qa_case',
    ]);

    const res = await tools.runEditQaTc(makePrincipal(), {
      projectKey: 'ATLAS',
      qaCaseId: CASE_ID,
      operations: [
        {
          type: 'add_sheet',
          sheetId: SHEET_ID,
          name: '초안',
          columns: [{ id: COL_ID, label: 'A', title: '항목' }],
          rows: [{ id: ROW_ID, name: 'TC-1' }],
        },
      ],
    });
    expect(res.ok).toBe(true);
    expect(checkWrite).toHaveBeenCalledWith(
      expect.anything(),
      AgentScope.enum['qa:write'],
    );
    expect(saveAgentDraft).toHaveBeenCalledTimes(1);
    const call = saveAgentDraft.mock.calls[0] as unknown[];
    expect(call[3]).toBe('grant-qa-1');
    const draftPayload = call[2] as {
      requestId: string;
      operations: { type: string; sheetId: string }[];
    };
    expect(typeof draftPayload.requestId).toBe('string');
    expect(draftPayload.operations).toMatchObject([
      { type: 'add_sheet', sheetId: SHEET_ID },
    ]);
  });

  it('update_qa_case는 done 상태를 agent.action_forbidden으로 차단하고 유효 수정은 위임한다', async () => {
    const update = vi
      .fn()
      .mockResolvedValue({ id: CASE_ID, status: 'in_progress' });
    const tools = new QaWriteTools(
      makeGuard(),
      { update } as unknown as QaCaseService,
      {} as QaTcService,
    );
    const principal = makePrincipal();

    const blocked = await tools.runUpdateQaCase(principal, {
      projectKey: 'ATLAS',
      qaCaseId: CASE_ID,
      status: 'done',
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.code).toBe('agent.action_forbidden');
    }
    expect(update).not.toHaveBeenCalled();

    const allowed = await tools.runUpdateQaCase(principal, {
      projectKey: 'ATLAS',
      qaCaseId: CASE_ID,
      build: '1.2.0',
      status: 'in_progress',
    });
    expect(allowed.ok).toBe(true);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('read가 없으면 update_qa_case 응답에 QA 건의 내용을 싣지 않는다', async () => {
    const qaCase = {
      id: CASE_ID,
      seq: 1,
      key: 'QA-1',
      status: 'in_progress',
      name: '남이 쓴 이름',
    };
    const tools = new QaWriteTools(
      makeGuard(),
      { update: vi.fn().mockResolvedValue(qaCase) } as unknown as QaCaseService,
      {} as QaTcService,
    );
    const input = { projectKey: 'ATLAS', qaCaseId: CASE_ID, build: '1.2.0' };

    const receipt = await tools.runUpdateQaCase(
      makePrincipal([AgentScope.enum['qa:write']]),
      input,
    );
    const { name: _name, ...rest } = qaCase;
    expect(receipt).toEqual({ ok: true, data: { qaCase: rest } });
    const full = await tools.runUpdateQaCase(makePrincipal(), input);
    expect(full).toEqual({ ok: true, data: { qaCase } });
  });
});

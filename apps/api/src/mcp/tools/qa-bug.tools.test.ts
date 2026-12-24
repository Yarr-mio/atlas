import { randomUUID } from 'node:crypto';
import {
  AgentScope,
  type QaBugDetail,
  type QaBugReport,
} from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { CreateQaBugDraftToolInput } from '@/mcp/core/qa-bug-tool-schemas.ts';
import { sliceBugReports } from '@/mcp/core/qa-format.ts';
import { QaBugTools } from '@/mcp/tools/qa-bug.tools.ts';
import type { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import type { QaBugService } from '@/modules/qa-case/qa-bug.service.ts';

const BUG_ID = randomUUID();
const CASE_ID = randomUUID();
const ROW_ID = randomUUID();
const USER_ID = randomUUID();
const BIG_TEXT_LEN = 30_000;

function makePrincipal(scopes: AgentScope[]): McpPrincipal {
  return {
    actor: {
      workspaceId: 'ws-1',
      slug: 'polaris',
      name: 'Polaris',
      userId: USER_ID,
      role: 'member',
    },
    userName: '테스터',
    userEmail: 'test@example.com',
    grantId: 'grant-qa-bug',
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set(scopes),
    projectIds: new Set(),
  };
}

function makeGuard(): McpToolGuard {
  return {
    checkRead: vi.fn().mockResolvedValue(null),
    checkWrite: vi.fn().mockResolvedValue(null),
    resolveProject: vi.fn().mockResolvedValue({
      ok: true,
      project: { id: 'p1', key: 'ATLAS' },
    }),
    run: (fn: () => Promise<unknown>) => fn(),
  } as unknown as McpToolGuard;
}

function makeReport(overrides: Partial<QaBugReport> = {}): QaBugReport {
  return {
    id: BUG_ID,
    seq: 1,
    key: 'BUG-1',
    kind: 'bug',
    title: '결제 오류',
    featureArea: '결제',
    severity: 'major',
    environment: 'dev',
    ownerPart: 'backend',
    status: 'drafting',
    reopened: false,
    qaCaseId: CASE_ID,
    qaCaseKey: 'QA-1',
    deviceInfo: null,
    repro: 'always',
    reproSteps: '1. 결제 클릭',
    expectedResult: '완료',
    actualResult: '500 오류',
    currentUi: null,
    expectedAfter: null,
    wantedChange: null,
    requestReason: null,
    keepImpact: null,
    symptom: null,
    impactScope: null,
    followUp: null,
    urgentAction: null,
    rootAction: null,
    links: [],
    attachments: [],
    createdBy: { userId: USER_ID, name: '테스터' },
    assignee: null,
    createdAt: '2026-12-25T00:00:00.000Z',
    updatedAt: '2026-12-25T00:00:00.000Z',
    ...overrides,
  };
}

function makeDetail(): QaBugDetail {
  return {
    ...makeReport(),
    assignedBy: null,
    fixRound: 0,
    fixes: [],
    activities: [],
  };
}

describe('QaBugTools', () => {
  it('도구 3종을 등록하고 list_qa_bug_reports 필터 · 분할을 처리한다', async () => {
    const list = vi
      .fn()
      .mockResolvedValue([
        makeReport({ seq: 2, key: 'BUG-2' }),
        makeReport({ seq: 1, key: 'BUG-1' }),
      ]);
    const tools = new QaBugTools(
      makeGuard(),
      { list } as unknown as QaBugService,
      {} as QaBugDetailService,
    );
    expect(tools.definitions().map((d) => d.name)).toEqual([
      'list_qa_bug_reports',
      'get_qa_bug_report',
      'create_qa_bug_report_draft',
    ]);

    const res = await tools.runListQaBugReports(
      makePrincipal([AgentScope.enum.read]),
      {
        projectKey: 'ATLAS',
        qaCaseId: CASE_ID,
        tcRowId: ROW_ID,
        filter: 'open',
        offset: 0,
        limit: 1,
      },
    );
    expect(res.ok).toBe(true);
    expect(list).toHaveBeenCalledWith(USER_ID, 'polaris', 'ATLAS', {
      qaCaseId: CASE_ID,
      tcRowId: ROW_ID,
      filter: 'open',
    });
    if (res.ok) {
      expect(res.data).toMatchObject({
        total: 2,
        returned: 1,
        hasMore: true,
        nextOffset: 1,
      });
    }
  });

  it('get_qa_bug_report는 bugId · bugKey · seq를 해석하고 미지정/오형식은 거부한다', async () => {
    const get = vi.fn().mockResolvedValue(makeDetail());
    const getBySeq = vi.fn().mockResolvedValue(makeDetail());
    const tools = new QaBugTools(
      makeGuard(),
      {} as QaBugService,
      { get, getBySeq } as unknown as QaBugDetailService,
    );
    const reader = makePrincipal([AgentScope.enum.read]);

    expect(
      (
        await tools.runGetQaBugReport(reader, {
          projectKey: 'ATLAS',
          bugId: BUG_ID,
        })
      ).ok,
    ).toBe(true);
    expect(get).toHaveBeenCalledWith(USER_ID, 'polaris', 'ATLAS', BUG_ID);

    expect(
      (
        await tools.runGetQaBugReport(reader, {
          projectKey: 'ATLAS',
          bugKey: 'BUG-1',
        })
      ).ok,
    ).toBe(true);
    expect(getBySeq).toHaveBeenCalledWith(USER_ID, 'polaris', 'ATLAS', 1);

    expect(
      (await tools.runGetQaBugReport(reader, { projectKey: 'ATLAS', seq: 3 }))
        .ok,
    ).toBe(true);
    expect(getBySeq).toHaveBeenLastCalledWith(USER_ID, 'polaris', 'ATLAS', 3);

    const invalid = await tools.runGetQaBugReport(reader, {
      projectKey: 'ATLAS',
      bugKey: 'QA-1',
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.code).toBe('agent.invalid_input');
    }
  });

  it('create_qa_bug_report_draft는 3종 모두 intent=draft를 강제하고 submit·오염 필드를 거부한다', async () => {
    const create = vi.fn().mockResolvedValue(makeReport());
    const checkWrite = vi.fn().mockResolvedValue(null);
    const guard = {
      checkWrite,
      resolveProject: vi.fn().mockResolvedValue({
        ok: true,
        project: { id: 'p1', key: 'ATLAS' },
      }),
      run: (fn: () => Promise<unknown>) => fn(),
    } as unknown as McpToolGuard;
    const tools = new QaBugTools(
      guard,
      { create } as unknown as QaBugService,
      {} as QaBugDetailService,
    );
    const writer = makePrincipal([
      AgentScope.enum.read,
      AgentScope.enum['qa:write'],
    ]);

    const cases = [
      { kind: 'bug', projectKey: 'ATLAS', title: '버그', reproSteps: '재현' },
      {
        kind: 'improvement',
        projectKey: 'ATLAS',
        title: '개선',
        wantedChange: '버튼',
      },
      {
        kind: 'incident',
        projectKey: 'ATLAS',
        title: '장애',
        symptom: '응답 없음',
      },
    ];
    for (const payload of cases) {
      const res = await tools.runCreateQaBugReportDraft(writer, payload);
      expect(res.ok).toBe(true);
    }
    expect(checkWrite).toHaveBeenCalledWith(
      expect.anything(),
      AgentScope.enum['qa:write'],
    );
    for (const [idx, kind] of (
      ['bug', 'improvement', 'incident'] as const
    ).entries()) {
      expect(create.mock.calls[idx]?.[3]).toMatchObject({
        kind,
        intent: 'draft',
      });
    }

    expect(
      CreateQaBugDraftToolInput.safeParse({
        kind: 'bug',
        projectKey: 'ATLAS',
        title: '직접 등록 시도',
        intent: 'submit',
      }).success,
    ).toBe(false);
    expect(
      CreateQaBugDraftToolInput.safeParse({
        kind: 'bug',
        projectKey: 'ATLAS',
        title: '종류 불일치',
        symptom: '장애 전용 필드',
      }).success,
    ).toBe(false);
  });

  it('sliceBugReports는 응답 크기 상한을 넘으면 truncatedBySize를 설정한다', () => {
    const huge = '가'.repeat(BIG_TEXT_LEN);
    const page = sliceBugReports(
      [
        makeReport({ seq: 2, key: 'BUG-2', reproSteps: huge }),
        makeReport({ seq: 1, key: 'BUG-1', reproSteps: huge }),
      ],
      0,
      10,
    );
    expect(page.returned).toBe(1);
    expect(page.truncatedBySize).toBe(true);
    expect(page.hasMore).toBe(true);
    expect(page.nextOffset).toBe(1);
  });
});

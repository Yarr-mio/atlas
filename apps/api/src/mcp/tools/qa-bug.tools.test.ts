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
import { QaBugTools } from '@/mcp/tools/qa-bug.tools.ts';
import type { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import type { QaBugService } from '@/modules/qa-case/qa-bug.service.ts';

const BUG_ID = randomUUID();
const CASE_ID = randomUUID();
const ROW_ID = randomUUID();
const USER_ID = randomUUID();
const BIG_COMMENT_LEN = 3_900;
const BIG_COMMENT_COUNT = 15;
const TOTAL_BUGS = 20;
const NOW = '2026-12-25T00:00:00.000Z';
const NULL_KEYS = [
  'deviceInfo',
  'currentUi',
  'expectedAfter',
  'wantedChange',
  'requestReason',
  'keepImpact',
  'symptom',
  'impactScope',
  'followUp',
  'urgentAction',
  'rootAction',
  'assignee',
  'reproSteps',
  'expectedResult',
  'actualResult',
  'featureArea',
  'severity',
  'environment',
  'ownerPart',
  'repro',
  'qaCaseId',
  'qaCaseKey',
];

const makePrincipal = (scopes: AgentScope[]): McpPrincipal => ({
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
});

const makeGuard = (checkWrite = vi.fn().mockResolvedValue(null)) =>
  ({
    checkRead: vi.fn().mockResolvedValue(null),
    checkWrite,
    resolveProject: vi
      .fn()
      .mockResolvedValue({ ok: true, project: { id: 'p1', key: 'ATLAS' } }),
    run: (fn: () => Promise<unknown>) => fn(),
  }) as unknown as McpToolGuard;

const makeReport = (overrides: Partial<QaBugReport> = {}): QaBugReport =>
  ({
    id: BUG_ID,
    seq: 1,
    key: 'BUG-1',
    kind: 'bug',
    title: '결제 오류',
    status: 'drafting',
    reopened: false,
    links: [],
    attachments: [],
    createdBy: { userId: USER_ID, name: '테스터' },
    createdAt: NOW,
    updatedAt: NOW,
    ...Object.fromEntries(NULL_KEYS.map((k) => [k, null])),
    ...overrides,
  }) as QaBugReport;

const makeDetail = (
  activities: QaBugDetail['activities'] = [],
): QaBugDetail => ({
  ...makeReport(),
  assignedBy: null,
  fixRound: 0,
  fixes: [],
  activities,
});

describe('QaBugTools', () => {
  it('#46 도구 3종 등록 및 list_qa_bug_reports DB 페이지네이션 위임', async () => {
    const listPage = vi.fn().mockResolvedValue({
      total: TOTAL_BUGS,
      items: [makeReport({ seq: 2, key: 'BUG-2' })],
    });
    const tools = new QaBugTools(
      makeGuard(),
      { listPage } as unknown as QaBugService,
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
        offset: 5,
        limit: 1,
      },
    );
    expect(res.ok).toBe(true);
    expect(listPage).toHaveBeenCalledWith(
      USER_ID,
      { ws: 'polaris', projectKey: 'ATLAS' },
      { qaCaseId: CASE_ID, tcRowId: ROW_ID, filter: 'open' },
      { offset: 5, limit: 1 },
    );
    if (res.ok) {
      expect(res.data).toMatchObject({
        total: TOTAL_BUGS,
        offset: 5,
        returned: 1,
        hasMore: true,
        nextOffset: 6,
      });
    }
  });

  it('#47 get_qa_bug_report ID 해석 · 미지정 거부 · 활동 기록 크기 분할', async () => {
    const activities: QaBugDetail['activities'] = Array.from(
      { length: BIG_COMMENT_COUNT },
      (_, idx) => ({
        id: randomUUID(),
        actor: { userId: USER_ID, name: '테스터' },
        via: null,
        body: `댓글-${idx}-${'가'.repeat(BIG_COMMENT_LEN)}`,
        detail: null,
        createdAt: NOW,
      }),
    );
    const get = vi.fn().mockResolvedValue(makeDetail(activities));
    const getBySeq = vi.fn().mockResolvedValue(makeDetail());
    const tools = new QaBugTools(
      makeGuard(),
      {} as QaBugService,
      { get, getBySeq } as unknown as QaBugDetailService,
    );
    const reader = makePrincipal([AgentScope.enum.read]);

    const bigRes = await tools.runGetQaBugReport(reader, {
      projectKey: 'ATLAS',
      bugId: BUG_ID,
    });
    expect(bigRes.ok && bigRes.data).toMatchObject({
      activitiesPage: {
        total: BIG_COMMENT_COUNT,
        truncatedBySize: true,
        hasMore: true,
      },
    });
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
    expect(!invalid.ok && invalid.code).toBe('agent.invalid_input');
  });

  it('#48 create_qa_bug_report_draft intent=draft 강제 · null 타 종류 허용/제거 · submit 거부', async () => {
    const create = vi.fn().mockResolvedValue(makeReport());
    const checkWrite = vi.fn().mockResolvedValue(null);
    const tools = new QaBugTools(
      makeGuard(checkWrite),
      { create } as unknown as QaBugService,
      {} as QaBugDetailService,
    );
    const writer = makePrincipal([
      AgentScope.enum.read,
      AgentScope.enum['qa:write'],
    ]);
    for (const payload of [
      {
        kind: 'bug',
        projectKey: 'ATLAS',
        title: '버그',
        reproSteps: '재현',
        currentUi: null,
        symptom: null,
      },
      {
        kind: 'improvement',
        projectKey: 'ATLAS',
        title: '개선',
        wantedChange: '버튼',
        reproSteps: null,
      },
      {
        kind: 'incident',
        projectKey: 'ATLAS',
        title: '장애',
        symptom: '응답 없음',
        wantedChange: null,
      },
    ]) {
      expect((await tools.runCreateQaBugReportDraft(writer, payload)).ok).toBe(
        true,
      );
    }
    expect(checkWrite).toHaveBeenCalledWith(
      expect.anything(),
      AgentScope.enum['qa:write'],
    );
    expect(create.mock.calls[0]?.[3]).toMatchObject({
      kind: 'bug',
      intent: 'draft',
    });
    expect(create.mock.calls[0]?.[3]).not.toHaveProperty('currentUi');
    expect(create.mock.calls[0]?.[3]).not.toHaveProperty('symptom');
    expect(create.mock.calls[1]?.[3]).toMatchObject({
      kind: 'improvement',
      intent: 'draft',
    });
    expect(create.mock.calls[2]?.[3]).toMatchObject({
      kind: 'incident',
      intent: 'draft',
    });
    expect(
      CreateQaBugDraftToolInput.safeParse({
        kind: 'bug',
        projectKey: 'ATLAS',
        title: 'x',
        intent: 'submit',
      }).success,
    ).toBe(false);
    expect(
      CreateQaBugDraftToolInput.safeParse({
        kind: 'bug',
        projectKey: 'ATLAS',
        title: 'x',
        symptom: '장애',
      }).success,
    ).toBe(false);
  });

  it('#45 초안은 작성자(토큰 주인)만 등록할 수 있다고 안내한다', async () => {
    const tools = new QaBugTools(
      makeGuard(),
      {
        create: vi.fn().mockResolvedValue(makeReport()),
      } as unknown as QaBugService,
      {} as QaBugDetailService,
    );
    const res = await tools.runCreateQaBugReportDraft(
      makePrincipal([AgentScope.enum['qa:write']]),
      {
        kind: 'bug',
        projectKey: 'ATLAS',
        title: '버그',
      },
    );
    const guidance = res.ok
      ? (res.data as { guidance: string[] }).guidance.join('\n')
      : '';
    const descriptions = tools
      .definitions()
      .map((item) => item.description)
      .join('\n');
    for (const text of [guidance, descriptions]) {
      expect(text).toContain('토큰 주인');
      expect(text).not.toContain('QA 담당자');
    }
    expect(guidance).toContain('상태: 작성 중');
  });
});

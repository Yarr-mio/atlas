import { randomUUID } from 'node:crypto';
import {
  AgentScope,
  ErrorCode,
  type QaCase,
  type QaTcWorkbook,
} from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/common/errors/app-error.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { sliceSheetRows } from '@/mcp/core/qa-format.ts';
import { QaReadTools } from '@/mcp/tools/qa-read.tools.ts';
import type { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import type { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';

const CASE_ID = randomUUID();
const SHEET_ID = randomUUID();
const COL_ID = randomUUID();
const ROW_1 = randomUUID();
const ROW_2 = randomUUID();
const USER_ID = randomUUID();
const NOT_FOUND_STATUS = 404;

function makePrincipal(): McpPrincipal {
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
    grantId: 'grant-1',
    connectionId: 'grant-1',
    grantType: 'pat',
    clientName: 'PAT',
    scopes: new Set([AgentScope.enum.read]),
    projectIds: new Set(),
  };
}

function makeGuard(): McpToolGuard {
  return {
    checkRead: vi.fn().mockResolvedValue(null),
    resolveProject: vi.fn().mockResolvedValue({
      ok: true,
      project: { id: 'p1', key: 'ATLAS' },
    }),
    run: (fn: () => Promise<unknown>) => fn(),
  } as unknown as McpToolGuard;
}

function makeCase(): QaCase {
  return {
    id: CASE_ID,
    seq: 1,
    key: 'QA-1',
    name: '결제 QA',
    scale: 'full',
    status: 'preparing',
    dueOn: null,
    build: '1.0.0',
    refs: [],
    targets: [],
    assignees: [{ userId: USER_ID, name: '테스터' }],
    createdBy: { userId: USER_ID, name: '테스터' },
    createdAt: '2026-12-24T00:00:00.000Z',
    updatedAt: '2026-12-24T00:00:00.000Z',
  };
}

function makeWorkbook(
  rows: QaTcWorkbook['content']['sheets'][0]['rows'],
): QaTcWorkbook {
  return {
    qaCaseId: CASE_ID,
    version: 2,
    collabName: `qa-tc:${CASE_ID}`,
    createdBy: { userId: USER_ID, name: '테스터' },
    createdAt: '2026-12-24T00:00:00.000Z',
    updatedBy: { userId: USER_ID, name: '테스터' },
    updatedAt: '2026-12-24T00:05:00.000Z',
    updatedActorKind: 'user',
    updatedViaGrantId: null,
    content: {
      sheets: [
        {
          id: SHEET_ID,
          name: '시트1',
          columns: [{ id: COL_ID, label: 'A', title: '테스트 항목' }],
          rows,
        },
      ],
    },
  };
}

describe('QaReadTools', () => {
  it('list_qa_cases · get_qa_case(qaKey, 워크북 없음 404 → null)를 처리한다', async () => {
    const getBySeq = vi.fn().mockResolvedValue(makeCase());
    const qaCases = {
      list: vi.fn().mockResolvedValue([makeCase()]),
      get: vi.fn().mockResolvedValue(makeCase()),
      getBySeq,
    } as unknown as QaCaseService;
    const qaTc = {
      get: vi
        .fn()
        .mockRejectedValue(
          new AppError(ErrorCode.RequestNotFound, NOT_FOUND_STATUS, '없음'),
        ),
    } as unknown as QaTcService;
    const tools = new QaReadTools(makeGuard(), qaCases, qaTc);
    const defs = tools.definitions();
    expect(defs.map((d) => d.name)).toEqual([
      'list_qa_cases',
      'get_qa_case',
      'read_qa_tc',
    ]);

    const principal = makePrincipal();
    const listRes = await tools.runListQaCases(principal, {
      projectKey: 'ATLAS',
    });
    expect(listRes.ok).toBe(true);

    const getRes = await tools.runGetQaCase(principal, {
      projectKey: 'ATLAS',
      qaKey: 'QA-1',
    });
    expect(getRes.ok).toBe(true);
    if (getRes.ok) {
      expect(getRes.data).toMatchObject({ workbook: null });
    }
    expect(getBySeq).toHaveBeenCalledWith(USER_ID, 'polaris', 'ATLAS', 1);
  });

  it('read_qa_tc가 시트 선택, 행 분할, 없는 시트 오류를 처리한다', async () => {
    const wb = makeWorkbook([
      {
        id: ROW_1,
        name: 'TC-1',
        result: null,
        note: '',
        cells: { [COL_ID]: '1' },
      },
      {
        id: ROW_2,
        name: 'TC-2',
        result: 'pass',
        note: '',
        cells: { [COL_ID]: '2' },
      },
    ]);
    const qaTc = {
      get: vi.fn().mockResolvedValue(wb),
    } as unknown as QaTcService;
    const tools = new QaReadTools(makeGuard(), {} as QaCaseService, qaTc);
    const principal = makePrincipal();

    const pageRes = await tools.runReadQaTc(principal, {
      projectKey: 'ATLAS',
      qaCaseId: CASE_ID,
      sheetId: SHEET_ID,
      offset: 0,
      limit: 1,
    });
    expect(pageRes.ok).toBe(true);
    if (pageRes.ok) {
      expect(pageRes.data).toMatchObject({
        sheet: { totalRows: 2, returnedRows: 1, hasMore: true, nextOffset: 1 },
      });
    }

    const missingRes = await tools.runReadQaTc(principal, {
      projectKey: 'ATLAS',
      qaCaseId: CASE_ID,
      sheetId: randomUUID(),
    });
    expect(missingRes.ok).toBe(false);
    if (!missingRes.ok) {
      expect(missingRes.code).toBe(ErrorCode.RequestNotFound);
    }
  });

  it('sliceSheetRows는 크기 상한을 넘는 다음 행에서 truncatedBySize를 표시한다', () => {
    const bigText = '가'.repeat(30_000);
    const wb = makeWorkbook([
      {
        id: ROW_1,
        name: '큰 행 1',
        result: null,
        note: '',
        cells: { [COL_ID]: bigText },
      },
      {
        id: ROW_2,
        name: '큰 행 2',
        result: null,
        note: '',
        cells: { [COL_ID]: bigText },
      },
    ]);
    const sliced = sliceSheetRows(wb.content.sheets[0]!, 0, 10);
    expect(sliced.returnedRows).toBe(1);
    expect(sliced.truncatedBySize).toBe(true);
    expect(sliced.hasMore).toBe(true);
    expect(sliced.nextOffset).toBe(1);
  });
});

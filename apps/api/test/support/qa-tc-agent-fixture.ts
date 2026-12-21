import { randomUUID } from 'node:crypto';
import type { QaTcWorkbook } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';
import { PROJECT_KEY } from './qa-case-fixture.ts';
import type { QaTcContext } from './qa-tc-fixture.ts';

export function agentService(c: QaTcContext): QaTcService {
  return c.auth.app.get(QaTcService);
}

export function agentParams(
  c: QaTcContext,
  qaCaseId: string,
  projectKey = PROJECT_KEY,
  ws = c.f.ws,
) {
  return { ws, projectKey, qaCaseId };
}

export function draftSheet(name = '에이전트 초안') {
  const sheetId = randomUUID();
  const columnId = randomUUID();
  const rows = [
    { id: randomUUID(), name: '초안 행 1' },
    { id: randomUUID(), name: '초안 행 2' },
  ];
  return {
    sheetId,
    columnId,
    rows,
    operations: [
      {
        type: 'add_sheet',
        sheetId,
        name,
        columns: [{ id: columnId, label: '', title: '테스트 항목' }],
        rows,
      },
      ...rows.map((row, index) => ({
        type: 'set_cell',
        sheetId,
        rowId: row.id,
        columnId,
        value: `초안 셀 ${index + 1}`,
      })),
    ],
  };
}

export function agentInput(
  operations: unknown[] = draftSheet().operations,
  baseVersion = 1,
  requestId = randomUUID(),
) {
  return { baseVersion, requestId, operations };
}

export async function failure(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AppError) {
      return { status: error.status, code: error.code };
    }
    throw error;
  }
  throw new Error('거절되지 않음');
}

export async function storedActor(c: QaTcContext, qaCaseId: string) {
  const tenant = c.testDb.db.tenant(c.f.workspaceId);
  const workbook = await tenant.qaTcWorkbook.findFirst({
    where: { qaCaseId },
  });
  const requests = await tenant.qaTcRequest.findMany({
    where: { qaCaseId },
    orderBy: { createdAt: 'asc' },
  });
  return { workbook, requests };
}

export function savedSheet(workbook: QaTcWorkbook, sheetId: string) {
  return workbook.content.sheets.find((sheet) => sheet.id === sheetId);
}

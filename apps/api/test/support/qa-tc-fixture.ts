import { randomUUID } from 'node:crypto';
import type { QaTcLockGrant, QaTcWorkbook } from '@polaris/schema';
import { afterAll, beforeAll, expect } from 'vitest';
import { type AuthApp, startAuthApp } from './auth-app.ts';
import {
  callQa,
  createQaCase,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './qa-case-fixture.ts';
import { startTestDatabase, type TestDatabase } from './test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './timeouts.ts';

const CREATED = 201;

export const BAD_REQUEST = 400;
export const CONFLICT = 409;
export const NO_CONTENT = 204;

export type QaTcContext = {
  testDb: TestDatabase;
  f: QaCaseFixture;
  auth: AuthApp;
};

/** TC 통합 문서 테스트용 데이터베이스와 QA 건 준비 */
export function useQaTcContext(): QaTcContext {
  const context = {} as QaTcContext;

  beforeAll(async () => {
    context.testDb = await startTestDatabase();
    context.auth = await startAuthApp(context.testDb.databaseUrl);
    context.f = await startQaCaseFixture(context.testDb, context.auth);
  }, CONTAINER_TIMEOUT_MS);

  afterAll(async () => {
    await context.auth.app.close();
    await context.testDb.stop();
  });

  return context;
}

export async function newCase(c: QaTcContext): Promise<string> {
  const created = await createQaCase(c.f, c.f.member.cookie, {
    name: `TC ${randomUUID().slice(0, 8)}`,
    assigneeIds: [c.f.member.id],
  });
  return created.id;
}

export function workbookPath(qaCaseId: string, suffix = ''): string {
  return `/${qaCaseId}/tc-workbook${suffix}`;
}

export async function createWorkbook(
  c: QaTcContext,
  qaCaseId: string,
): Promise<QaTcWorkbook> {
  const response = await callQa(
    c.f,
    workbookPath(qaCaseId),
    c.f.member.cookie,
    {
      method: 'POST',
    },
  );
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaTcWorkbook;
}

export async function readWorkbook(
  c: QaTcContext,
  qaCaseId: string,
  cookie = c.f.member.cookie,
): Promise<QaTcWorkbook> {
  const response = await callQa(c.f, workbookPath(qaCaseId), cookie);
  expect(response.status).toBe(OK);
  return (await response.json()) as QaTcWorkbook;
}

export function acquire(
  c: QaTcContext,
  qaCaseId: string,
  cookie = c.f.member.cookie,
  body: Record<string, unknown> = {},
): Promise<Response> {
  return callQa(c.f, workbookPath(qaCaseId, '/lock'), cookie, {
    method: 'POST',
    body,
  });
}

export async function grant(
  c: QaTcContext,
  qaCaseId: string,
  cookie = c.f.member.cookie,
  body: Record<string, unknown> = {},
): Promise<QaTcLockGrant> {
  const response = await acquire(c, qaCaseId, cookie, body);
  expect(response.status).toBe(OK);
  return (await response.json()) as QaTcLockGrant;
}

export function patch(
  c: QaTcContext,
  qaCaseId: string,
  cookie: string,
  body: Record<string, unknown>,
): Promise<Response> {
  return callQa(c.f, workbookPath(qaCaseId), cookie, {
    method: 'PATCH',
    body,
  });
}

export function firstSheet(workbook: QaTcWorkbook) {
  const sheet = workbook.content.sheets[0];
  const row = sheet?.rows[0];
  const column = sheet?.columns[0];
  if (!sheet || !row || !column) {
    throw new Error('기본 내용 없음');
  }
  return { sheet, row, column };
}

export function cellOp(
  workbook: QaTcWorkbook,
  value: string,
  columnIndex = 0,
  rowIndex = 0,
) {
  const { sheet } = firstSheet(workbook);
  const row = sheet.rows[rowIndex];
  const column = sheet.columns[columnIndex];
  if (!row || !column) {
    throw new Error('행 또는 열 없음');
  }
  return {
    type: 'set_cell',
    sheetId: sheet.id,
    rowId: row.id,
    columnId: column.id,
    value,
  };
}

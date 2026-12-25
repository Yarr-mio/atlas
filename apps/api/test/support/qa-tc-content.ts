import { randomUUID } from 'node:crypto';
import type { QaTcContent, QaTcRow } from '@polaris/schema';
import { callQa, CREATED, type QaCaseFixture } from './qa-case-fixture.ts';
import { expect } from 'vitest';

/** TC 통합 문서를 만들고 내용을 주어진 행으로 바꿈, state를 비워 JSON 내용을 읽게 함 */
export async function writeTcRows(
  f: QaCaseFixture,
  qaCaseId: string,
  rows: Partial<QaTcRow>[],
): Promise<void> {
  const tenant = f.testDb.db.tenant(f.workspaceId);
  const existing = await tenant.qaTcWorkbook.findFirst({ where: { qaCaseId } });
  if (!existing) {
    const created = await callQa(
      f,
      `/${qaCaseId}/tc-workbook`,
      f.member.cookie,
      { method: 'POST' },
    );
    expect(created.status).toBe(CREATED);
  }
  const content: QaTcContent = {
    sheets: [
      {
        id: randomUUID(),
        name: '시트1',
        columns: [],
        rows: rows.map((row) => ({
          id: randomUUID(),
          name: '',
          result: null,
          note: '',
          cells: {},
          ...row,
        })),
      },
    ],
  };
  await tenant.qaTcWorkbook.updateMany({
    where: { qaCaseId },
    data: { state: null, content },
  });
}

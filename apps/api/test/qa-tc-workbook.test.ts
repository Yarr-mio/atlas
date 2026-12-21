import { randomUUID } from 'node:crypto';
import {
  applyQaTcOperation,
  defaultQaTcContent,
  projectQaTc,
} from '@polaris/doc-model';
import {
  QA_TC_DEFAULT_COLUMN_TITLES,
  QA_TC_DEFAULT_ROW_COUNT,
  QA_TC_DEFAULT_SHEET_NAME,
  qaTcCollabName,
  type QaTcOperation,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { connect, waitFor } from './support/collab-client.ts';
import {
  createWorkbook,
  firstSheet,
  newCase,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const STORE_TIMEOUT_MS = 30_000;
const c = useQaTcContext();

describe('TC 통합 문서 생성과 조회', () => {
  it('만들면 기본 시트, 열, 빈 행이 있고 다시 조회해도 같다', async () => {
    const id = await newCase(c);
    const created = await createWorkbook(c, id);
    expect(created.version).toBe(1);
    expect(created.content.sheets).toHaveLength(1);
    const { sheet } = firstSheet(created);
    expect(sheet.name).toBe(QA_TC_DEFAULT_SHEET_NAME);
    expect(sheet.columns.map((column) => column.title)).toEqual([
      ...QA_TC_DEFAULT_COLUMN_TITLES,
    ]);
    expect(sheet.rows).toHaveLength(QA_TC_DEFAULT_ROW_COUNT);
    expect(created.updatedBy.userId).toBe(c.f.member.id);
    expect(created.createdBy?.userId).toBe(c.f.member.id);
    expect(created.collabName).toBe(qaTcCollabName(id));

    const loaded = await readWorkbook(c, id);
    expect(loaded.content).toEqual(created.content);
  });

  it('이미 있으면 다시 만들어도 기존 내용을 돌려준다', async () => {
    const id = await newCase(c);
    const first = await createWorkbook(c, id);
    const second = await createWorkbook(c, id);
    expect(second.content).toEqual(first.content);
  });

  it('Y.Doc 상태가 없는 기존 JSON 내용을 협업 연결에서 읽는다', async () => {
    const id = await newCase(c);
    await createWorkbook(c, id);
    const content = defaultQaTcContent();
    content.sheets[0]!.name = '기존 데이터';
    await c.testDb.db.tenant(c.f.workspaceId).qaTcWorkbook.updateMany({
      where: { qaCaseId: id },
      data: { content, state: null },
    });
    expect((await readWorkbook(c, id)).content).toEqual(content);
    const client = await connect(
      c.auth.baseUrl,
      qaTcCollabName(id),
      c.f.member.cookie,
    );
    expect(projectQaTc(client.doc)).toEqual(content);
    client.close();
  });
});

describe('협업 변경 저장', () => {
  it(
    '셀, 결과, 비고, 행과 시트를 바꾸고 다시 읽으면 복원된다',
    async () => {
      const id = await newCase(c);
      const workbook = await createWorkbook(c, id);
      const { sheet, row, column } = firstSheet(workbook);
      const client = await connect(
        c.auth.baseUrl,
        qaTcCollabName(id),
        c.f.member.cookie,
      );
      const newRow = randomUUID();
      const newSheet = randomUUID();
      for (const operation of [
        {
          type: 'set_cell',
          sheetId: sheet.id,
          rowId: row.id,
          columnId: column.id,
          value: '한글 셀',
        },
        {
          type: 'set_result',
          sheetId: sheet.id,
          rowId: row.id,
          result: 'pass',
        },
        { type: 'set_note', sheetId: sheet.id, rowId: row.id, note: '비고' },
        { type: 'add_row', sheetId: sheet.id, rowId: newRow, name: '추가 행' },
        {
          type: 'add_sheet',
          sheetId: newSheet,
          name: '시트2',
          columns: [],
          rows: [],
        },
      ] satisfies QaTcOperation[]) {
        applyQaTcOperation(client.doc, operation);
      }
      client.close();
      const loaded = await waitFor(async () => {
        const current = await readWorkbook(c, id);
        return current.content.sheets.length === 2 ? current : null;
      });
      const saved = firstSheet(loaded).sheet;
      expect(saved.rows[0]?.cells[column.id]).toBe('한글 셀');
      expect(saved.rows[0]?.result).toBe('pass');
      expect(saved.rows[0]?.note).toBe('비고');
      expect(saved.rows.some((item) => item.id === newRow)).toBe(true);
      expect(loaded.content.sheets[1]?.name).toBe('시트2');
      expect(loaded.version).toBeGreaterThan(1);
    },
    STORE_TIMEOUT_MS,
  );
});

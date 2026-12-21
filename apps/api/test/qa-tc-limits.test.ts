import { randomUUID } from 'node:crypto';
import {
  QA_TC_CELL_MAX,
  QA_TC_COLUMN_LIMIT,
  type QaTcContent,
  type QaTcWorkbook,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  BAD_REQUEST,
  cellOp,
  createWorkbook,
  firstSheet,
  grant,
  newCase,
  patch,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const BIG_ROW_COUNT = 30;
const c = useQaTcContext();

async function save(id: string, workbook: QaTcWorkbook, operations: unknown[]) {
  const lock = await grant(c, id, c.f.member.cookie, { takeover: true });
  return patch(c, id, c.f.member.cookie, {
    lockToken: lock.lockToken,
    baseVersion: workbook.version,
    requestId: randomUUID(),
    operations,
  });
}

function oversizedContent(content: QaTcContent): QaTcContent {
  const big = structuredClone(content);
  const sheet = big.sheets[0];
  if (!sheet) {
    throw new Error('시트 없음');
  }
  sheet.columns = Array.from({ length: QA_TC_COLUMN_LIMIT }, () => ({
    id: randomUUID(),
    label: '',
    title: '열',
  }));
  sheet.rows = Array.from({ length: BIG_ROW_COUNT }, () => ({
    id: randomUUID(),
    name: '',
    result: null,
    note: '',
    cells: Object.fromEntries(
      sheet.columns.map((column) => [column.id, '가'.repeat(QA_TC_CELL_MAX)]),
    ),
  }));
  return big;
}

describe('TC 통합 문서 상한과 ID 검증', () => {
  it('마지막 시트 삭제와 상한 초과를 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet } = firstSheet(workbook);
    const lastSheet = await save(id, workbook, [
      { type: 'delete_sheet', sheetId: sheet.id },
    ]);
    expect(lastSheet.status).toBe(BAD_REQUEST);

    const tooLong = await save(id, workbook, [
      cellOp(workbook, '가'.repeat(QA_TC_CELL_MAX + 1)),
    ]);
    expect(tooLong.status).toBe(BAD_REQUEST);

    const columns = Array.from({ length: QA_TC_COLUMN_LIMIT }, () => ({
      type: 'add_column',
      sheetId: sheet.id,
      columnId: randomUUID(),
      title: '열',
    }));
    const tooManyColumns = await save(id, workbook, columns);
    expect(tooManyColumns.status).toBe(BAD_REQUEST);
    expect(await tooManyColumns.json()).toMatchObject({
      code: 'qa.tc_limit_exceeded',
    });

    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(1);
    expect(firstSheet(loaded).sheet.columns).toHaveLength(3);
  });

  it('변경 뒤 저장된 통합 문서가 크기 상한을 넘으면 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const big = oversizedContent(workbook.content);
    await c.testDb.db.tenant(c.f.workspaceId).qaTcWorkbook.updateMany({
      where: { qaCaseId: id },
      data: { content: big },
    });
    const tooBig = await save(id, workbook, [
      {
        type: 'rename_sheet',
        sheetId: firstSheet(workbook).sheet.id,
        name: '크기',
      },
    ]);
    expect(tooBig.status).toBe(BAD_REQUEST);
    expect(await tooBig.json()).toMatchObject({
      code: 'qa.tc_limit_exceeded',
    });
    expect((await readWorkbook(c, id)).version).toBe(1);
  });

  it('중복 ID와 다른 시트에 속한 행을 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet, row, column } = firstSheet(workbook);
    const duplicate = await save(id, workbook, [
      { type: 'add_row', sheetId: sheet.id, rowId: row.id },
    ]);
    expect(duplicate.status).toBe(BAD_REQUEST);

    const otherSheet = randomUUID();
    const otherRow = randomUUID();
    const foreign = await save(id, workbook, [
      {
        type: 'add_sheet',
        sheetId: otherSheet,
        name: '다른 시트',
        columns: [],
        rows: [{ id: otherRow, name: '' }],
      },
      {
        type: 'set_cell',
        sheetId: sheet.id,
        rowId: otherRow,
        columnId: column.id,
        value: '소속 오류',
      },
    ]);
    expect(foreign.status).toBe(BAD_REQUEST);
    expect((await readWorkbook(c, id)).content.sheets).toHaveLength(1);
  });
});

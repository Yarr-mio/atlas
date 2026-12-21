import { randomUUID } from 'node:crypto';
import {
  QA_TC_DEFAULT_COLUMN_TITLES,
  QA_TC_DEFAULT_ROW_COUNT,
  QA_TC_DEFAULT_SHEET_NAME,
  type QaTcWorkbook,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { OK } from './support/qa-case-fixture.ts';
import {
  BAD_REQUEST,
  cellOp,
  CONFLICT,
  createWorkbook,
  firstSheet,
  grant,
  newCase,
  patch,
  readWorkbook,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const c = useQaTcContext();

async function save(
  id: string,
  workbook: QaTcWorkbook,
  operations: unknown[],
  baseVersion = workbook.version,
) {
  const lock = await grant(c, id);
  return patch(c, id, c.f.member.cookie, {
    lockToken: lock.lockToken,
    baseVersion,
    requestId: randomUUID(),
    operations,
  });
}

function allChanges(workbook: QaTcWorkbook) {
  const { sheet, row, column } = firstSheet(workbook);
  const newRow = randomUUID();
  const newColumn = randomUUID();
  const newSheet = randomUUID();
  return {
    newRow,
    newColumn,
    operations: [
      cellOp(workbook, '한글 셀'),
      { type: 'set_result', sheetId: sheet.id, rowId: row.id, result: 'pass' },
      { type: 'set_note', sheetId: sheet.id, rowId: row.id, note: '비고' },
      { type: 'rename_row', sheetId: sheet.id, rowId: row.id, name: '행 이름' },
      { type: 'add_row', sheetId: sheet.id, rowId: newRow, name: '추가 행' },
      {
        type: 'add_column',
        sheetId: sheet.id,
        columnId: newColumn,
        label: 'D',
        title: '추가 열',
      },
      {
        type: 'set_column_label',
        sheetId: sheet.id,
        columnId: column.id,
        label: '항목',
      },
      {
        type: 'set_column_title',
        sheetId: sheet.id,
        columnId: column.id,
        title: '바꾼 제목',
      },
      {
        type: 'add_sheet',
        sheetId: newSheet,
        name: '시트2',
        columns: [],
        rows: [],
      },
      { type: 'rename_sheet', sheetId: newSheet, name: '둘째 시트' },
      { type: 'delete_row', sheetId: sheet.id, rowId: sheet.rows[1]?.id },
      {
        type: 'delete_column',
        sheetId: sheet.id,
        columnId: sheet.columns[2]?.id,
      },
    ],
  };
}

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
    expect(sheet.columns.every((column) => column.label === '')).toBe(true);
    expect(sheet.rows).toHaveLength(QA_TC_DEFAULT_ROW_COUNT);
    expect(sheet.rows.every((row) => row.result === null)).toBe(true);
    expect(created.updatedBy.userId).toBe(c.f.member.id);

    const loaded = await readWorkbook(c, id);
    expect(loaded.content).toEqual(created.content);
  });

  it('이미 있으면 다시 만들어도 기존 내용을 돌려준다', async () => {
    const id = await newCase(c);
    const first = await createWorkbook(c, id);
    const second = await createWorkbook(c, id);
    expect(second.content).toEqual(first.content);
  });
});

describe('변경 저장', () => {
  it('셀, 결과, 비고, 행과 열, 시트를 바꾸고 다시 읽으면 복원된다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet, column } = firstSheet(workbook);
    const changes = allChanges(workbook);
    const response = await save(id, workbook, changes.operations);
    expect(response.status).toBe(OK);
    expect(await response.json()).toEqual({ version: 2 });

    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(2);
    const saved = firstSheet(loaded).sheet;
    expect(saved.rows[0]?.cells[column.id]).toBe('한글 셀');
    expect(saved.rows[0]?.result).toBe('pass');
    expect(saved.rows[0]?.note).toBe('비고');
    expect(saved.rows[0]?.name).toBe('행 이름');
    expect(saved.rows.some((row) => row.id === changes.newRow)).toBe(true);
    expect(saved.rows.some((row) => row.id === sheet.rows[1]?.id)).toBe(false);
    expect(saved.columns.some((item) => item.id === changes.newColumn)).toBe(
      true,
    );
    expect(saved.columns.some((item) => item.id === sheet.columns[2]?.id)).toBe(
      false,
    );
    expect(saved.columns[0]?.label).toBe('항목');
    expect(saved.columns[0]?.title).toBe('바꾼 제목');
    expect(loaded.content.sheets[1]?.name).toBe('둘째 시트');
    expect(loaded.updatedBy.userId).toBe(c.f.member.id);
  });

  it('version이 다르면 409이고 내용은 그대로다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const response = await save(
      id,
      workbook,
      [cellOp(workbook, '충돌')],
      workbook.version + 1,
    );
    expect(response.status).toBe(CONFLICT);
    expect(await response.json()).toMatchObject({
      code: 'qa.tc_version_conflict',
    });
    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(1);
    expect(firstSheet(loaded).row.cells).toEqual({});
  });

  it('같은 requestId를 다시 보내면 두 번 반영하지 않고 성공한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const lock = await grant(c, id);
    const body = {
      lockToken: lock.lockToken,
      baseVersion: 1,
      requestId: randomUUID(),
      operations: [cellOp(workbook, '한 번')],
    };
    expect((await patch(c, id, c.f.member.cookie, body)).status).toBe(OK);
    const second = await patch(c, id, c.f.member.cookie, body);
    expect(second.status).toBe(OK);
    expect(await second.json()).toEqual({ version: 2 });
    expect((await readWorkbook(c, id)).version).toBe(2);

    const next = await patch(c, id, c.f.member.cookie, {
      lockToken: lock.lockToken,
      baseVersion: 2,
      requestId: randomUUID(),
      operations: [cellOp(workbook, '다음')],
    });
    expect(next.status).toBe(OK);
    const replay = await patch(c, id, c.f.member.cookie, body);
    expect(replay.status).toBe(OK);
    expect(await replay.json()).toEqual({ version: 2 });
    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(3);
    expect(firstSheet(loaded).row.cells[firstSheet(loaded).column.id]).toBe(
      '다음',
    );
  });

  it('서로 다른 QA 건에서 같은 requestId를 써도 각각 반영된다', async () => {
    const firstId = await newCase(c);
    const secondId = await newCase(c);
    const firstWorkbook = await createWorkbook(c, firstId);
    const secondWorkbook = await createWorkbook(c, secondId);
    const firstLock = await grant(c, firstId);
    const secondLock = await grant(c, secondId);
    const requestId = randomUUID();

    const first = await patch(c, firstId, c.f.member.cookie, {
      lockToken: firstLock.lockToken,
      baseVersion: 1,
      requestId,
      operations: [cellOp(firstWorkbook, '첫 QA 건')],
    });
    expect(first.status).toBe(OK);
    expect(await first.json()).toEqual({ version: 2 });

    const second = await patch(c, secondId, c.f.member.cookie, {
      lockToken: secondLock.lockToken,
      baseVersion: 1,
      requestId,
      operations: [cellOp(secondWorkbook, '둘째 QA 건')],
    });
    expect(second.status).toBe(OK);
    expect(await second.json()).toEqual({ version: 2 });

    const loadedFirst = await readWorkbook(c, firstId);
    const loadedSecond = await readWorkbook(c, secondId);
    expect(loadedFirst.version).toBe(2);
    expect(loadedSecond.version).toBe(2);
    expect(
      firstSheet(loadedFirst).row.cells[firstSheet(loadedFirst).column.id],
    ).toBe('첫 QA 건');
    expect(
      firstSheet(loadedSecond).row.cells[firstSheet(loadedSecond).column.id],
    ).toBe('둘째 QA 건');
  });

  it('operation 하나가 실패하면 요청 전체가 반영되지 않는다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet, column } = firstSheet(workbook);
    const response = await save(id, workbook, [
      cellOp(workbook, '먼저 바꿈'),
      {
        type: 'set_cell',
        sheetId: sheet.id,
        rowId: randomUUID(),
        columnId: column.id,
        value: '없는 행',
      },
    ]);
    expect(response.status).toBe(BAD_REQUEST);
    const loaded = await readWorkbook(c, id);
    expect(loaded.version).toBe(1);
    expect(firstSheet(loaded).row.cells).toEqual({});
  });
});

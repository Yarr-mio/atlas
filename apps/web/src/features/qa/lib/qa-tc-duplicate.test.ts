import { defaultQaTcContent } from '@polaris/doc-model';
import { QA_TC_ROW_LIMIT, type QaTcSheet } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { planDuplicate } from './qa-tc-duplicate';
import { QaTcColumnKind } from './qa-tc-selection-range';

function sheetOf(): QaTcSheet {
  return defaultQaTcContent().sheets[0]!;
}

function range(top: number, bottom = top, left = 1, right = left) {
  return {
    anchor: { row: top, col: left },
    focus: { row: bottom, col: right },
  };
}

function setColumn(sheet: QaTcSheet, values: string[]) {
  const id = sheet.columns[0]!.id;
  values.forEach((value, index) => {
    sheet.rows[index]!.cells[id] = value;
  });
}

function columnValues(
  sheet: QaTcSheet,
  plan: ReturnType<typeof planDuplicate>,
) {
  const id = sheet.columns[0]!.id;
  const values = sheet.rows.map((row) => row.cells[id] ?? '');
  for (const added of plan.addedRows) {
    values.push('');
    expect(added).not.toBe('');
  }
  for (const write of plan.writes) {
    const index = [
      ...sheet.rows.map((row) => row.id),
      ...plan.addedRows,
    ].indexOf(write.rowId);
    if (write.column.kind === QaTcColumnKind.cell) {
      values[index] = String(write.value ?? '');
    }
  }
  return values;
}

let next = 0;
const newId = () => `dup-${(next += 1)}`;

describe('TC 아래로 복제', () => {
  it('A 첫 행만 값이 있고 나머지가 빈 선택 범위는 아래로 채운다', () => {
    const sheet = sheetOf();
    setColumn(sheet, ['가']);
    const plan = planDuplicate(sheet, range(0, 2), newId);
    expect(columnValues(sheet, plan).slice(0, 3)).toEqual(['가', '가', '가']);
    expect(plan.addedRows).toHaveLength(0);
  });

  it('B 값이 있는 칸 1개는 열의 마지막 값 아래 빈 칸에 1개 복제한다', () => {
    const sheet = sheetOf();
    setColumn(sheet, ['가', '나', '다']);
    const plan = planDuplicate(sheet, range(0), newId);
    expect(columnValues(sheet, plan).slice(0, 4)).toEqual([
      '가',
      '나',
      '다',
      '가',
    ]);
    expect(plan.selection).toEqual(range(3));
  });

  it('C 가와 나를 선택하면 다 아래에 가와 나를 복제한다', () => {
    const sheet = sheetOf();
    setColumn(sheet, ['가', '나', '다', '']);
    const plan = planDuplicate(sheet, range(0, 1), newId);
    expect(columnValues(sheet, plan).slice(0, 5)).toEqual([
      '가',
      '나',
      '다',
      '가',
      '나',
    ]);
    expect(plan.selection).toEqual(range(3, 4));
  });

  it('부족한 행은 자동으로 추가한다', () => {
    const sheet = sheetOf();
    setColumn(sheet, ['가', '나', '다', '라', '마']);
    const plan = planDuplicate(sheet, range(0, 1), newId);
    expect(plan.error).toBeNull();
    expect(plan.addedRows).toHaveLength(2);
    expect(columnValues(sheet, plan).slice(5)).toEqual(['가', '나']);
  });

  it('500행을 넘는 복제는 전체 미적용 오류를 낸다', () => {
    const sheet = sheetOf();
    const id = sheet.columns[0]!.id;
    sheet.rows = Array.from({ length: QA_TC_ROW_LIMIT }, (_, index) => ({
      id: `row-${index}`,
      name: '',
      result: null,
      note: '',
      cells: { [id]: index === QA_TC_ROW_LIMIT - 1 ? '끝' : '' },
    }));
    const plan = planDuplicate(sheet, range(QA_TC_ROW_LIMIT - 1), newId);
    expect(plan.error).toBe('복제할 내용이 상한을 넘어 적용하지 않았습니다.');
    expect(plan.addedRows).toHaveLength(0);
    expect(plan.writes).toHaveLength(0);
  });

  it('행 이름 번호는 열의 마지막 번호에 이어 증가한다', () => {
    const sheet = sheetOf();
    sheet.rows[0]!.name = 'TC1';
    sheet.rows[1]!.name = 'TC2';
    sheet.rows[2]!.name = 'TC3';
    const plan = planDuplicate(sheet, range(0, 0, 0), newId);
    expect(plan.writes.map((write) => write.value)).toEqual(['TC4']);
    sheet.rows[0]!.name = '로그인';
    sheet.rows[1]!.name = '';
    sheet.rows[2]!.name = '';
    const plain = planDuplicate(sheet, range(0, 0, 0), newId);
    expect(plain.writes.map((write) => write.value)).toEqual(['로그인']);
  });

  it('결과 칸의 진행 전은 빈 값으로 보고 마지막 결과 아래에 복제한다', () => {
    const sheet = sheetOf();
    const resultCol = sheet.columns.length + 1;
    sheet.rows[0]!.result = 'pass';
    sheet.rows[1]!.result = 'fail';
    const plan = planDuplicate(sheet, range(0, 0, resultCol), newId);
    expect(plan.writes).toHaveLength(1);
    expect(plan.writes[0]?.value).toBe('pass');
    expect(plan.writes[0]?.rowId).toBe(sheet.rows[2]!.id);
  });

  it('여러 열은 선택 열 중 가장 아래 값이 있는 행 다음부터 복제한다', () => {
    const sheet = sheetOf();
    setColumn(sheet, ['가']);
    sheet.rows[3]!.cells[sheet.columns[1]!.id] = '나';
    const plan = planDuplicate(sheet, range(0, 0, 1, 2), newId);
    expect(plan.selection?.anchor.row).toBe(4);
    expect(plan.writes.map((write) => write.rowId)).toEqual([
      sheet.rows[4]!.id,
      sheet.rows[4]!.id,
    ]);
  });
});

import { defaultQaTcContent } from '@polaris/doc-model';
import { QA_TC_CELL_MAX, QA_TC_ROW_LIMIT } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  copyRange,
  planFillDown,
  planPaste,
  previewProblem,
} from './qa-tc-clipboard';
import { QaTcColumnKind } from './qa-tc-selection-range';
import { parseTsv, toTsv } from './qa-tc-tsv';

function sheetOf() {
  const content = defaultQaTcContent();
  const sheet = content.sheets[0]!;
  sheet.rows[0]!.name = 'TC1';
  return { content, sheet };
}

function range(top: number, left: number, bottom = top, right = left) {
  return {
    anchor: { row: top, col: left },
    focus: { row: bottom, col: right },
  };
}

let next = 0;
const newId = () => `added-${(next += 1)}`;

describe('TC 붙여넣기와 복제', () => {
  it('엑셀의 여러 행과 열을 붙여넣고 모자란 행을 추가한다', () => {
    const { sheet } = sheetOf();
    const text = 'a\tb\nc\td\ne\tf\ng\th\ni\tj\nk\tl';
    const plan = planPaste(sheet, range(0, 1), text, newId);
    expect(plan.error).toBeNull();
    expect(plan.addedRows).toHaveLength(1);
    expect(plan.writes).toHaveLength(12);
  });

  it('값 하나는 선택 범위 전체에 붙여넣는다', () => {
    const { sheet } = sheetOf();
    const plan = planPaste(sheet, range(0, 1, 2, 2), '하나', newId);
    expect(plan.writes.map((write) => write.value)).toEqual(
      Array.from({ length: 6 }, () => '하나'),
    );
  });

  it('환경별 결과 열이 일반 열 사이에 있어도 보이는 순서대로 복사하고 붙여넣는다', () => {
    const { sheet } = sheetOf();
    const [first, env, last] = sheet.columns;
    env!.kind = 'env_result';
    sheet.rows[0]!.cells = {
      [first!.id]: '앞',
      [env!.id]: 'pass',
      [last!.id]: '뒤',
    };
    const text = copyRange(sheet, range(0, 1, 0, 3));
    expect(text).toBe('앞\t성공\t뒤');
    const plan = planPaste(sheet, range(1, 1), text, newId);
    expect(
      plan.writes.map((write) => [write.column.columnId, write.value]),
    ).toEqual([
      [first!.id, '앞'],
      [env!.id, 'pass'],
      [last!.id, '뒤'],
    ]);
  });

  it('결과 문구를 저장 값으로 바꾸고 알 수 없는 문구는 건너뛴다', () => {
    const { sheet } = sheetOf();
    const resultCol = sheet.columns.length + 1;
    const plan = planPaste(
      sheet,
      range(0, resultCol),
      '성공\n실패\n진행 중\n진행 전\n보류',
      newId,
    );
    expect(plan.writes.map((write) => write.value)).toEqual([
      'pass',
      'fail',
      'in_progress',
      null,
    ]);
    expect(plan.skippedResults).toBe(1);
    expect(
      plan.writes.every((write) => write.column.kind === QaTcColumnKind.result),
    ).toBe(true);
  });

  it('오른쪽 끝을 넘는 열은 건너뛴 수로 센다', () => {
    const { sheet } = sheetOf();
    const last = sheet.columns.length + 2;
    const plan = planPaste(sheet, range(0, last), '비고\t밖1\t밖2', newId);
    expect(plan.writes).toHaveLength(1);
    expect(plan.skippedColumns).toBe(2);
  });

  it('행 상한을 넘는 붙여넣기는 전체 적용을 막는다', () => {
    const { content, sheet } = sheetOf();
    const text = Array.from({ length: QA_TC_ROW_LIMIT + 1 }, () => '값').join(
      '\n',
    );
    const plan = planPaste(sheet, range(0, 1), text, newId);
    expect(plan.error).toBe('붙여넣을 내용이 상한을 넘어 적용하지 않았습니다.');
    expect(previewProblem(content, sheet.id, plan)).toBeNull();
  });

  it('글자 수 상한을 넘는 붙여넣기는 미리보기에서 막는다', () => {
    const { content, sheet } = sheetOf();
    const plan = planPaste(
      sheet,
      range(0, 1),
      '가'.repeat(QA_TC_CELL_MAX + 1),
      newId,
    );
    expect(previewProblem(content, sheet.id, plan)).toBe(
      '붙여넣을 내용이 상한을 넘어 적용하지 않았습니다.',
    );
  });

  it('아래로 복제하면 TC1이 TC2와 TC3으로 늘고 끝 번호 없는 이름은 같다', () => {
    const { sheet } = sheetOf();
    const numbered = planFillDown(sheet, range(0, 0, 2, 0));
    expect(numbered.writes.map((write) => write.value)).toEqual(['TC2', 'TC3']);
    sheet.rows[0]!.name = '로그인';
    const plain = planFillDown(sheet, range(0, 0, 2, 0));
    expect(plain.writes.map((write) => write.value)).toEqual([
      '로그인',
      '로그인',
    ]);
    sheet.rows[0]!.cells[sheet.columns[0]!.id] = '항목';
    const cell = planFillDown(sheet, range(0, 1, 2, 1));
    expect(cell.writes.map((write) => write.value)).toEqual(['항목', '항목']);
  });

  it('복사한 범위는 탭과 줄바꿈으로 나누고 따옴표 안 줄바꿈을 유지한다', () => {
    const { sheet } = sheetOf();
    const columnId = sheet.columns[0]!.id;
    sheet.rows[0]!.cells[columnId] = '여러\n줄';
    sheet.rows[0]!.cells[sheet.columns[1]!.id] = '절차';
    const text = copyRange(sheet, range(0, 1, 0, 2));
    expect(parseTsv(text)).toEqual([['여러\n줄', '절차']]);
    expect(parseTsv(toTsv([['a\tb', 'c"d'], ['e']]))).toEqual([
      ['a\tb', 'c"d'],
      ['e'],
    ]);
    expect(parseTsv('x\ty\r\nz\r\n')).toEqual([['x', 'y'], ['z']]);
  });
});

import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  addQaTcEnvColumn,
  convertQaTcColumnToEnv,
  deleteQaTcRows,
  moveQaTcRow,
} from './qa-tc-env-commands.ts';
import { addQaTcColumn, setQaTcCell } from './qa-tc-commands.ts';
import {
  defaultQaTcContent,
  encodeQaTcDoc,
  qaTcDocFromContent,
  qaTcDocFromState,
} from './qa-tc-import.ts';
import { setQaTcRowField } from './qa-tc-commands.ts';
import { renumberQaTcRows } from './qa-tc-numbering.ts';
import { projectQaTc } from './qa-tc-structure.ts';
import { checkQaTcDoc } from './qa-tc-validation.ts';

function rows(names: string[]) {
  return names.map((name, index) => ({ id: `r${index}`, name }));
}

function renamed(
  before: string[],
  after: string[],
  ids = after.map((_, index) => `r${index}`),
) {
  const source = rows(before);
  const current = after.map((name, index) => ({
    id: ids[index] ?? '',
    name,
  }));
  const changes = renumberQaTcRows(source, current);
  return current.map((row) => changes.get(row.id) ?? row.name);
}

function documentWith(names: string[]) {
  const content = defaultQaTcContent();
  const sheet = content.sheets[0]!;
  sheet.rows = names.map((name) => ({
    id: crypto.randomUUID(),
    name,
    result: null,
    note: '',
    cells: {},
  }));
  return { doc: qaTcDocFromContent(content), sheet };
}

function namesOf(doc: Y.Doc) {
  return projectQaTc(doc).sheets[0]!.rows.map((row) => row.name);
}

describe('TC 행 번호 재배치', () => {
  it('TC1, TC3, TC5에서 TC1을 지우면 TC1, TC2가 된다', () => {
    expect(
      renamed(['TC1', 'TC3', 'TC5'], ['TC3', 'TC5'], ['r1', 'r2']),
    ).toEqual(['TC1', 'TC2']);
  });

  it('중간 행 삭제, 자릿수와 띄어쓰기, 중복 번호, 다른 접두사를 처리한다', () => {
    expect(
      renamed(
        ['TC-001', 'TC-002', 'TC-003'],
        ['TC-001', 'TC-003'],
        ['r0', 'r2'],
      ),
    ).toEqual(['TC-001', 'TC-002']);
    expect(
      renamed(['TC 1', 'TC 1', 'BUG 4'], ['TC 1', 'TC 1', 'BUG 4']),
    ).toEqual(['TC 1', 'TC 2', 'BUG 4']);
    expect(renamed(['로그인', 'TC2'], ['로그인', 'TC2'])).toEqual([
      '로그인',
      'TC2',
    ]);
  });

  it('행 삭제와 위아래 이동이 번호를 정리하고 실행 취소 한 번으로 되돌린다', () => {
    const { doc, sheet } = documentWith(['TC1', 'TC3', 'TC5']);
    const undo = new Y.UndoManager(doc);
    const ids = sheet.rows.map((row) => row.id);
    deleteQaTcRows(doc, { sheetId: sheet.id, rowIds: [ids[0]!] });
    expect(namesOf(doc)).toEqual(['TC1', 'TC2']);
    undo.undo();
    expect(namesOf(doc)).toEqual(['TC1', 'TC3', 'TC5']);

    moveQaTcRow(doc, {
      sheetId: sheet.id,
      rowId: ids[2]!,
      afterRowId: null,
    });
    expect(namesOf(doc)).toEqual(['TC1', 'TC2', 'TC3']);
    expect(projectQaTc(doc).sheets[0]!.rows[0]!.id).toBe(ids[2]);
    undo.undo();
    expect(namesOf(doc)).toEqual(['TC1', 'TC3', 'TC5']);
    expect(projectQaTc(doc).sheets[0]!.rows.map((row) => row.id)).toEqual(ids);
    undo.destroy();
  });

  it('이동한 행의 셀, 결과, 비고를 함께 옮긴다', () => {
    const { doc, sheet } = documentWith(['TC1', 'TC2']);
    const row = sheet.rows[1]!;
    const column = sheet.columns[0]!;
    setQaTcCell(doc, {
      sheetId: sheet.id,
      rowId: row.id,
      columnId: column.id,
      value: '내용',
    });
    moveQaTcRow(doc, { sheetId: sheet.id, rowId: row.id, afterRowId: null });
    const moved = projectQaTc(doc).sheets[0]!.rows[0]!;
    expect(moved.id).toBe(row.id);
    expect(moved.cells[column.id]).toBe('내용');
  });

  it('이동한 순서가 저장 후 다시 읽어도 유지되고 아래로 이동도 번호를 정리한다', () => {
    const { doc, sheet } = documentWith(['TC1', 'TC3', 'TC5']);
    const ids = sheet.rows.map((row) => row.id);
    setQaTcRowField(doc, {
      sheetId: sheet.id,
      rowId: ids[0]!,
      field: 'result',
      value: 'pass',
    });
    setQaTcRowField(doc, {
      sheetId: sheet.id,
      rowId: ids[0]!,
      field: 'note',
      value: '비고',
    });
    moveQaTcRow(doc, {
      sheetId: sheet.id,
      rowId: ids[0]!,
      afterRowId: ids[1]!,
    });
    const reloaded = projectQaTc(qaTcDocFromState(encodeQaTcDoc(doc)))
      .sheets[0]!;
    expect(reloaded.rows.map((row) => row.id)).toEqual([
      ids[1],
      ids[0],
      ids[2],
    ]);
    expect(reloaded.rows.map((row) => row.name)).toEqual(['TC1', 'TC2', 'TC3']);
    expect(reloaded.rows[1]).toMatchObject({ result: 'pass', note: '비고' });
  });

  it('두 접속자의 이동이 서로 반영되고 동시 이동 뒤 다음 이동에서 번호를 정리한다', () => {
    const { doc: left, sheet } = documentWith(['TC1', 'TC2', 'TC3', 'TC4']);
    const right = qaTcDocFromState(encodeQaTcDoc(left));
    const ids = sheet.rows.map((row) => row.id);
    moveQaTcRow(left, {
      sheetId: sheet.id,
      rowId: ids[3]!,
      afterRowId: null,
    });
    Y.applyUpdate(right, encodeQaTcDoc(left));
    expect(projectQaTc(right).sheets[0]!.rows.map((row) => row.id)).toEqual(
      projectQaTc(left).sheets[0]!.rows.map((row) => row.id),
    );

    moveQaTcRow(left, {
      sheetId: sheet.id,
      rowId: ids[1]!,
      afterRowId: ids[2]!,
    });
    moveQaTcRow(right, {
      sheetId: sheet.id,
      rowId: ids[2]!,
      afterRowId: null,
    });
    const fromLeft = encodeQaTcDoc(left);
    const fromRight = encodeQaTcDoc(right);
    Y.applyUpdate(left, fromRight);
    Y.applyUpdate(right, fromLeft);

    moveQaTcRow(left, {
      sheetId: sheet.id,
      rowId: ids[0]!,
      afterRowId: projectQaTc(left).sheets[0]!.rows.at(-1)!.id,
    });
    const names = namesOf(left);
    const numbers = names.map((name) => Number(name.slice(2)));
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});

describe('TC 환경별 결과 열', () => {
  it('환경 열을 결과 열 앞에 모으고 기존 문서는 일반 열로 읽는다', () => {
    const { doc, sheet } = documentWith(['TC1']);
    addQaTcEnvColumn(doc, {
      sheetId: sheet.id,
      id: crypto.randomUUID(),
      name: 'iPhone',
    });
    const normal = crypto.randomUUID();
    addQaTcColumn(doc, { sheetId: sheet.id, id: normal, title: '일반' });
    const columns = projectQaTc(doc).sheets[0]!.columns;
    expect(columns.at(-1)?.kind).toBe('env_result');
    expect(columns.at(-2)?.id).toBe(normal);
    expect(columns[0]).not.toHaveProperty('kind');
    expect(() =>
      addQaTcEnvColumn(doc, {
        sheetId: sheet.id,
        id: crypto.randomUUID(),
        name: ' iphone ',
      }),
    ).toThrow('같은 이름');
  });

  it('알 수 없는 환경 결과 값은 보존하고 저장 검증을 통과한다', () => {
    const { doc, sheet } = documentWith(['TC1']);
    const id = crypto.randomUUID();
    addQaTcEnvColumn(doc, { sheetId: sheet.id, id, name: 'Android' });
    setQaTcCell(doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: id,
      value: '보류',
    });
    expect(checkQaTcDoc(doc).ok).toBe(true);
    expect(projectQaTc(doc).sheets[0]!.rows[0]!.cells[id]).toBe('보류');
  });

  it('일반 열 전환은 결과 표기를 통일하고 알 수 없는 값이면 중단한다', () => {
    const { doc, sheet } = documentWith(['TC1', 'TC2']);
    const column = sheet.columns[0]!;
    setQaTcCell(doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: column.id,
      value: '성공',
    });
    convertQaTcColumnToEnv(doc, { sheetId: sheet.id, columnId: column.id });
    const projected = projectQaTc(doc).sheets[0]!;
    expect(projected.columns.find((item) => item.id === column.id)?.kind).toBe(
      'env_result',
    );
    expect(projected.rows[0]!.cells[column.id]).toBe('pass');

    const other = sheet.columns[1]!;
    setQaTcCell(doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[1]!.id,
      columnId: other.id,
      value: '보류',
    });
    expect(() =>
      convertQaTcColumnToEnv(doc, { sheetId: sheet.id, columnId: other.id }),
    ).toThrow();
  });

  it('열 전환과 다른 셀의 글자 입력이 동시에 일어나도 다른 변경을 유지한다', () => {
    const { doc: left, sheet } = documentWith(['TC1', 'TC2']);
    const column = sheet.columns[0]!;
    const other = sheet.columns[1]!;
    setQaTcCell(left, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: column.id,
      value: '성공',
    });
    const right = qaTcDocFromState(encodeQaTcDoc(left));
    convertQaTcColumnToEnv(left, { sheetId: sheet.id, columnId: column.id });
    setQaTcCell(right, {
      sheetId: sheet.id,
      rowId: sheet.rows[1]!.id,
      columnId: other.id,
      value: '동시 입력',
    });
    const fromLeft = encodeQaTcDoc(left);
    Y.applyUpdate(left, encodeQaTcDoc(right));
    Y.applyUpdate(right, fromLeft);
    for (const doc of [left, right]) {
      const projected = projectQaTc(doc).sheets[0]!;
      expect(
        projected.columns.find((item) => item.id === column.id)?.kind,
      ).toBe('env_result');
      expect(projected.rows[0]!.cells[column.id]).toBe('pass');
      expect(projected.rows[1]!.cells[other.id]).toBe('동시 입력');
    }
  });
});

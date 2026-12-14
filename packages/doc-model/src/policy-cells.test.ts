import { describe, expect, it } from 'vitest';
import { CellBlock, CellMark, parseCellFormat } from './policy-cell-format.ts';
import {
  applyPolicyCellFormat,
  clearPolicyCells,
  mergePolicyCells,
  setPolicyCell,
  unmergePolicyCells,
} from './policy-cell-commands.ts';
import { setup, table } from './policy-test-fixture.ts';

describe('정책 셀 · 병합', () => {
  it('셀 편집 · 셀 서식 · 셀 지우기(값만)', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    setPolicyCell(
      doc,
      { rowId: rowIds[0]!, columnId: columnIds[1]! },
      '회원 가입',
    );
    applyPolicyCellFormat(
      doc,
      { rowId: rowIds[0]!, columnId: columnIds[1]! },
      CellBlock.Heading2,
    );
    applyPolicyCellFormat(
      doc,
      { rowId: rowIds[0]!, columnId: columnIds[1]! },
      CellMark.Bold,
    );
    const row = table(doc, tableId).rows[0]!;
    expect(row.cells[columnIds[1]!]).toBe('회원 가입');
    expect(parseCellFormat(row.formats[columnIds[1]!])).toEqual({
      block: CellBlock.Heading2,
      marks: [CellMark.Bold],
    });
    clearPolicyCells(doc, tableId, {
      rowFrom: rowIds[0]!,
      rowTo: rowIds[0]!,
      columnFrom: columnIds[0]!,
      columnTo: columnIds[4]!,
    });
    const cleared = table(doc, tableId).rows[0]!;
    expect(cleared.cells).toEqual({});
    expect(cleared.formats[columnIds[1]!]).toBe('h2 bold');
  });

  it('셀 병합: 정책 코드 칸이 든 범위 · 한 칸은 거절, 풀면 가려진 값이 다시 보인다(POL-22)', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    const withCode = {
      rowFrom: rowIds[0]!,
      rowTo: rowIds[1]!,
      columnFrom: columnIds[0]!,
      columnTo: columnIds[1]!,
    };
    expect(mergePolicyCells(doc, tableId, withCode)).toBe(false);
    const single = {
      rowFrom: rowIds[0]!,
      rowTo: rowIds[0]!,
      columnFrom: columnIds[2]!,
      columnTo: columnIds[2]!,
    };
    expect(mergePolicyCells(doc, tableId, single)).toBe(false);

    setPolicyCell(
      doc,
      { rowId: rowIds[1]!, columnId: columnIds[3]! },
      '가려질 값',
    );
    const range = {
      rowFrom: rowIds[1]!,
      rowTo: rowIds[0]!,
      columnFrom: columnIds[3]!,
      columnTo: columnIds[2]!,
    };
    expect(mergePolicyCells(doc, tableId, range)).toBe(true);
    expect(table(doc, tableId).merges).toEqual([
      expect.objectContaining({
        rowStart: 0,
        rowEnd: 1,
        columnStart: 2,
        columnEnd: 3,
      }),
    ]);
    expect(unmergePolicyCells(doc, tableId, single)).toBe(true);
    const view = table(doc, tableId);
    expect(view.merges).toEqual([]);
    expect(view.rows[1]!.cells[columnIds[3]!]).toBe('가려질 값');
  });

  it('병합 범위가 기존 병합에 걸치면 넓혀 하나로 바꾼다', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    mergePolicyCells(doc, tableId, {
      rowFrom: rowIds[0]!,
      rowTo: rowIds[1]!,
      columnFrom: columnIds[2]!,
      columnTo: columnIds[2]!,
    });
    mergePolicyCells(doc, tableId, {
      rowFrom: rowIds[1]!,
      rowTo: rowIds[2]!,
      columnFrom: columnIds[2]!,
      columnTo: columnIds[3]!,
    });
    expect(table(doc, tableId).merges).toEqual([
      expect.objectContaining({
        rowStart: 0,
        rowEnd: 2,
        columnStart: 2,
        columnEnd: 3,
      }),
    ]);
  });
});

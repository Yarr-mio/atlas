import { randomUUID } from 'node:crypto';
import {
  QA_TC_DEFAULT_ROW_COUNT,
  QA_TC_ROW_LIMIT,
  QA_TC_SHEET_LIMIT,
} from '@polaris/schema';
import { defaultQaTcContent } from './qa-tc-import.ts';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  addQaTcRow,
  addQaTcSheet,
  deleteQaTcItem,
  restoreQaTcItem,
  setQaTcCell,
  setQaTcRowField,
} from './qa-tc-commands.ts';
import { diffQaTc } from './qa-tc-history.ts';
import {
  encodeQaTcDoc,
  qaTcDocFromContent,
  qaTcDocFromState,
} from './qa-tc-import.ts';
import { projectQaTc, QaTcItemType } from './qa-tc-structure.ts';
import { checkQaTcDoc } from './qa-tc-validation.ts';
import { ItemKey, itemsOf } from './structure.ts';

function seeded() {
  const content = defaultQaTcContent();
  const doc = qaTcDocFromContent(content);
  const sheet = content.sheets[0]!;
  return {
    content,
    doc,
    sheet,
    row: sheet.rows[0]!,
    column: sheet.columns[0]!,
  };
}

function sync(from: Y.Doc, to: Y.Doc) {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from));
}

describe('TC Y.Doc 모델', () => {
  it('기본 내용을 초기화하고 기존 내용으로 투영한다', () => {
    const { content, doc } = seeded();
    expect(projectQaTc(doc)).toEqual(content);
    expect(content.sheets[0]?.rows).toHaveLength(QA_TC_DEFAULT_ROW_COUNT);
    expect(checkQaTcDoc(doc).ok).toBe(true);
    const restored = qaTcDocFromState(encodeQaTcDoc(doc));
    expect(projectQaTc(restored)).toEqual(content);
  });

  it('시트와 행을 추가하고 셀, 결과, 비고를 수정한다', () => {
    const { doc, sheet, row, column } = seeded();
    const sheetId = randomUUID();
    addQaTcSheet(doc, {
      sheetId,
      name: '추가 시트',
      columns: [],
      rows: [],
    });
    const rowId = randomUUID();
    addQaTcRow(doc, { sheetId: sheet.id, id: rowId, name: '추가 행' });
    setQaTcCell(doc, {
      sheetId: sheet.id,
      rowId: row.id,
      columnId: column.id,
      value: '셀 값',
    });
    setQaTcRowField(doc, {
      sheetId: sheet.id,
      rowId: row.id,
      field: 'result',
      value: 'pass',
    });
    setQaTcRowField(doc, {
      sheetId: sheet.id,
      rowId: row.id,
      field: 'note',
      value: '비고',
    });
    const content = projectQaTc(doc);
    expect(content.sheets.map((item) => item.name)).toContain('추가 시트');
    expect(content.sheets[0]?.rows.some((item) => item.id === rowId)).toBe(
      true,
    );
    expect(content.sheets[0]?.rows[0]).toMatchObject({
      result: 'pass',
      note: '비고',
      cells: { [column.id]: '셀 값' },
    });
  });

  it('삭제는 소프트 삭제이고 복원하면 내용이 돌아온다', () => {
    const { doc, sheet, row, column } = seeded();
    setQaTcCell(doc, {
      sheetId: sheet.id,
      rowId: row.id,
      columnId: column.id,
      value: '보존',
    });
    deleteQaTcItem(doc, {
      sheetId: sheet.id,
      itemId: row.id,
      type: 'row',
    });
    expect(itemsOf(doc).get(row.id)?.get(ItemKey.Deleted)).toBe(true);
    expect(
      projectQaTc(doc).sheets[0]?.rows.some((item) => item.id === row.id),
    ).toBe(false);
    expect(restoreQaTcItem(doc, row.id)).toBe(true);
    expect(projectQaTc(doc).sheets[0]?.rows[0]?.cells[column.id]).toBe('보존');
  });

  it('시트 개수와 행 개수 상한을 유지한다', () => {
    const { doc, sheet } = seeded();
    for (let index = 1; index < QA_TC_SHEET_LIMIT; index += 1) {
      addQaTcSheet(doc, {
        sheetId: randomUUID(),
        name: `시트${index + 1}`,
        columns: [],
        rows: [],
      });
    }
    expect(() =>
      addQaTcSheet(doc, {
        sheetId: randomUUID(),
        name: '초과',
        columns: [],
        rows: [],
      }),
    ).toThrow();

    const rows = projectQaTc(doc).sheets[0]!.rows.length;
    for (let index = rows; index < QA_TC_ROW_LIMIT; index += 1) {
      addQaTcRow(doc, { sheetId: sheet.id, id: randomUUID() });
    }
    expect(() =>
      addQaTcRow(doc, { sheetId: sheet.id, id: randomUUID() }),
    ).toThrow();
    expect(qaTcDocFromContent(projectQaTc(doc))).toBeDefined();
    expect(QaTcItemType.sheet).toBe('qa_tc_sheet');
  });
});

describe('TC 동시 편집 병합', () => {
  it('서로 다른 셀의 동시 수정은 모두 유지된다', () => {
    const { doc, sheet, row, column } = seeded();
    const otherColumn = sheet.columns[1]!;
    const left = qaTcDocFromState(encodeQaTcDoc(doc));
    const right = qaTcDocFromState(encodeQaTcDoc(doc));
    setQaTcCell(left, {
      sheetId: sheet.id,
      rowId: row.id,
      columnId: column.id,
      value: '왼쪽',
    });
    setQaTcCell(right, {
      sheetId: sheet.id,
      rowId: row.id,
      columnId: otherColumn.id,
      value: '오른쪽',
    });
    sync(left, right);
    sync(right, left);
    const cells = projectQaTc(left).sheets[0]!.rows[0]!.cells;
    expect(cells[column.id]).toBe('왼쪽');
    expect(cells[otherColumn.id]).toBe('오른쪽');
    expect(projectQaTc(right)).toEqual(projectQaTc(left));
  });

  it('같은 셀의 동시 수정은 같은 최종 상태로 수렴한다', () => {
    const { doc, sheet, row, column } = seeded();
    const left = qaTcDocFromState(encodeQaTcDoc(doc));
    const right = qaTcDocFromState(encodeQaTcDoc(doc));
    const target = { sheetId: sheet.id, rowId: row.id, columnId: column.id };
    setQaTcCell(left, { ...target, value: '왼쪽' });
    setQaTcCell(right, { ...target, value: '오른쪽' });
    sync(left, right);
    sync(right, left);
    expect(projectQaTc(left)).toEqual(projectQaTc(right));
    expect(['왼쪽', '오른쪽']).toContain(
      projectQaTc(left).sheets[0]!.rows[0]!.cells[column.id],
    );
  });

  it('동시 행 추가와 동시 시트 추가에서 항목이 유실되지 않는다', () => {
    const { doc, sheet } = seeded();
    const left = qaTcDocFromState(encodeQaTcDoc(doc));
    const right = qaTcDocFromState(encodeQaTcDoc(doc));
    const leftRow = randomUUID();
    const rightRow = randomUUID();
    const leftSheet = randomUUID();
    const rightSheet = randomUUID();
    addQaTcRow(left, { sheetId: sheet.id, id: leftRow });
    addQaTcRow(right, { sheetId: sheet.id, id: rightRow });
    addQaTcSheet(left, {
      sheetId: leftSheet,
      name: '왼쪽 시트',
      columns: [],
      rows: [],
    });
    addQaTcSheet(right, {
      sheetId: rightSheet,
      name: '오른쪽 시트',
      columns: [],
      rows: [],
    });
    sync(left, right);
    sync(right, left);
    const content = projectQaTc(left);
    const rowIds = content.sheets
      .find((item) => item.id === sheet.id)!
      .rows.map((item) => item.id);
    expect(rowIds).toEqual(expect.arrayContaining([leftRow, rightRow]));
    expect(content.sheets.map((item) => item.id)).toEqual(
      expect.arrayContaining([leftSheet, rightSheet]),
    );
    expect(projectQaTc(right)).toEqual(content);
  });

  it('행 삭제와 수정이 동시에 일어나도 삭제 표시와 수정 값이 남고 복원할 수 있다', () => {
    const { doc, sheet, row, column } = seeded();
    const left = qaTcDocFromState(encodeQaTcDoc(doc));
    const right = qaTcDocFromState(encodeQaTcDoc(doc));
    deleteQaTcItem(left, {
      sheetId: sheet.id,
      itemId: row.id,
      type: 'row',
    });
    setQaTcCell(right, {
      sheetId: sheet.id,
      rowId: row.id,
      columnId: column.id,
      value: '동시 수정',
    });
    sync(left, right);
    sync(right, left);
    expect(itemsOf(left).get(row.id)?.get(ItemKey.Deleted)).toBe(true);
    restoreQaTcItem(left, row.id);
    expect(projectQaTc(left).sheets[0]!.rows[0]!.cells[column.id]).toBe(
      '동시 수정',
    );
    const history = diffQaTc(doc, right);
    expect(history.map((item) => item.afterValue)).toContain('동시 수정');
  });
});

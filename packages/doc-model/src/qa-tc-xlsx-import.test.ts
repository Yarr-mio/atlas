import {
  QA_TC_ROW_LIMIT,
  QA_TC_SHEET_LIMIT,
  type QaTcSheet,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { defaultQaTcContent, qaTcDocFromContent } from './qa-tc-import.ts';
import { importQaTcSheets } from './qa-tc-xlsx-import.ts';
import { projectQaTc } from './qa-tc-structure.ts';
import { setQaTcCell } from './qa-tc-commands.ts';

function imported(name: string, rows = 1): QaTcSheet {
  const columnId = crypto.randomUUID();
  return {
    id: crypto.randomUUID(),
    name,
    columns: [{ id: columnId, label: '', title: '테스트 항목' }],
    rows: Array.from({ length: rows }, (_, index) => ({
      id: crypto.randomUUID(),
      name: `행${index + 1}`,
      result: index === 0 ? 'pass' : null,
      note: '한글 비고',
      cells: { [columnId]: `한글 항목 ${index + 1}` },
    })),
  };
}

function seeded() {
  const content = defaultQaTcContent();
  return { content, doc: qaTcDocFromContent(content) };
}

describe('xlsx 시트 가져오기 명령', () => {
  it('새 시트를 뒤에 추가하고 기존 시트는 유지하며 한 번의 갱신으로 반영한다', () => {
    const { content, doc } = seeded();
    const before = projectQaTc(doc).sheets[0];
    let updates = 0;
    doc.on('update', () => {
      updates += 1;
    });
    const first = imported('한글 시트');
    const second = imported('둘째 시트');
    importQaTcSheets(doc, { sheets: [first, second] });
    const sheets = projectQaTc(doc).sheets;
    expect(updates).toBe(1);
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      '시트1',
      '한글 시트',
      '둘째 시트',
    ]);
    expect(sheets[0]).toEqual(before);
    expect(sheets[1]).toEqual({
      ...first,
      columns: first.columns.map((column) => ({ ...column, type: 'text' })),
    });
    expect(content.sheets).toHaveLength(1);
  });

  it('빈 기본 시트는 제거 후보일 때 같은 트랜잭션에서 제거한다', () => {
    const { content, doc } = seeded();
    let updates = 0;
    doc.on('update', () => {
      updates += 1;
    });
    importQaTcSheets(doc, {
      sheets: [imported('가져옴')],
      defaultSheetId: content.sheets[0]!.id,
    });
    expect(updates).toBe(1);
    expect(projectQaTc(doc).sheets.map((sheet) => sheet.name)).toEqual([
      '가져옴',
    ]);
  });

  it('기본 시트에 내용이 있으면 제거하지 않는다', () => {
    const { content, doc } = seeded();
    const sheet = content.sheets[0]!;
    setQaTcCell(doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: sheet.columns[0]!.id,
      value: '작성한 내용',
    });
    importQaTcSheets(doc, {
      sheets: [imported('가져옴')],
      defaultSheetId: sheet.id,
    });
    expect(projectQaTc(doc).sheets.map((item) => item.name)).toEqual([
      '시트1',
      '가져옴',
    ]);
  });

  it('상한을 넘으면 아무것도 추가하지 않는다', () => {
    const { doc } = seeded();
    const before = Y.encodeStateAsUpdate(doc);
    expect(() =>
      importQaTcSheets(doc, {
        sheets: [imported('행 초과', QA_TC_ROW_LIMIT + 1)],
      }),
    ).toThrow();
    expect(() =>
      importQaTcSheets(doc, {
        sheets: Array.from({ length: QA_TC_SHEET_LIMIT }, (_, index) =>
          imported(`시트 ${index}`),
        ),
      }),
    ).toThrow();
    expect(Y.encodeStateAsUpdate(doc)).toEqual(before);
  });

  it('실행 취소 origin으로 적용하면 한 번에 되돌린다', () => {
    const { doc } = seeded();
    const origin = {};
    const undo = new Y.UndoManager(doc, { trackedOrigins: new Set([origin]) });
    importQaTcSheets(doc, { sheets: [imported('되돌릴 시트')] }, origin);
    expect(projectQaTc(doc).sheets).toHaveLength(2);
    undo.undo();
    expect(projectQaTc(doc).sheets.map((sheet) => sheet.name)).toEqual([
      '시트1',
    ]);
  });
});

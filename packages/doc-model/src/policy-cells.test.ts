import { PrdNodeType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { ensurePolicyCellBody } from './policy-cell-body.ts';
import {
  clearPolicyCells,
  mergePolicyCells,
  setPolicyCell,
  unmergePolicyCells,
} from './policy-cell-commands.ts';
import { prdBodyJson } from './prd.ts';
import { setup, table } from './policy-test-fixture.ts';
import { itemsOf } from './structure.ts';

const N = PrdNodeType.enum;
const ORIGIN = {};

function paragraph(text: string): Y.XmlElement {
  const element = new Y.XmlElement(N.paragraph);
  element.insert(0, [new Y.XmlText(text)]);
  return element;
}

describe('정책 셀 본문(POL-21)', () => {
  it('셀은 블록 본문이고, 선택 함수는 평문(블록을 줄바꿈으로 이음)과 블록을 준다', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    const cell = { rowId: rowIds[0]!, columnId: columnIds[1]! };
    const body = ensurePolicyCellBody(doc, cell)!;
    expect(prdBodyJson(body)).toEqual([
      { type: N.paragraph, attrs: {}, content: [] },
    ]);
    expect(table(doc, tableId).rows[0]!.cells).toEqual({});

    const heading = new Y.XmlElement(N.heading);
    heading.setAttribute('level', 2 as unknown as string);
    heading.insert(0, [new Y.XmlText('가입 조건')]);
    const list = new Y.XmlElement(N.bullet_list);
    const item = new Y.XmlElement(N.list_item);
    item.insert(0, [paragraph('만 14세 이상')]);
    list.insert(0, [item]);
    body.delete(0, body.length);
    body.insert(0, [heading, list, new Y.XmlElement(N.paragraph)]);

    const row = table(doc, tableId).rows[0]!;
    expect(row.cells[cell.columnId]).toBe('가입 조건\n만 14세 이상');
    expect(row.blocks[cell.columnId]).toMatchObject([
      { type: N.heading, attrs: { level: 2 } },
      { type: N.bullet_list },
      { type: N.paragraph },
    ]);
    expect(ensurePolicyCellBody(doc, cell)).toBe(body);
  });

  it('예전 셀(글자 + format:)은 그 서식대로 보이고, 편집을 시작하면 글을 잃지 않고 블록으로 바뀐다', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    const columnId = columnIds[1]!;
    const row = itemsOf(doc).get(rowIds[0]!)!;
    row.set(`cell:${columnId}`, '가입\n조건');
    row.set(`format:${columnId}`, 'h1 bold');
    const legacy = [
      {
        type: N.heading,
        attrs: { level: 1 },
        content: [{ type: 'text', text: '가입', marks: { strong: {} } }],
      },
      {
        type: N.heading,
        attrs: { level: 1 },
        content: [{ type: 'text', text: '조건', marks: { strong: {} } }],
      },
    ];
    const view = table(doc, tableId).rows[0]!;
    expect(view.cells[columnId]).toBe('가입\n조건');
    expect(view.blocks[columnId]).toEqual(legacy);

    const undo = new Y.UndoManager(doc, { trackedOrigins: new Set([ORIGIN]) });
    const body = ensurePolicyCellBody(doc, { rowId: rowIds[0]!, columnId })!;
    expect(prdBodyJson(body)).toEqual(legacy);
    expect(row.get(`cell:${columnId}`)).toBe(body);
    expect(row.has(`format:${columnId}`)).toBe(false);
    expect(table(doc, tableId).rows[0]!.cells[columnId]).toBe('가입\n조건');
    expect(undo.canUndo()).toBe(false);
  });

  it('셀 지우기(값만): 블록 셀 · 예전 셀 모두 지우고 병합은 그대로, 실행 취소로 돌아온다', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    setPolicyCell(doc, { rowId: rowIds[0]!, columnId: columnIds[1]! }, '가입');
    const legacyRow = itemsOf(doc).get(rowIds[1]!)!;
    legacyRow.set(`cell:${columnIds[1]!}`, '탈퇴');
    legacyRow.set(`format:${columnIds[1]!}`, 'h2');
    const merge = {
      rowFrom: rowIds[0]!,
      rowTo: rowIds[1]!,
      columnFrom: columnIds[2]!,
      columnTo: columnIds[3]!,
    };
    mergePolicyCells(doc, tableId, merge);
    const undo = new Y.UndoManager(doc, { trackedOrigins: new Set([ORIGIN]) });

    clearPolicyCells(
      doc,
      tableId,
      {
        rowFrom: rowIds[0]!,
        rowTo: rowIds[1]!,
        columnFrom: columnIds[0]!,
        columnTo: columnIds[4]!,
      },
      ORIGIN,
    );
    const cleared = table(doc, tableId);
    expect(cleared.rows.map((row) => row.cells)).toEqual([{}, {}, {}]);
    expect(cleared.rows.map((row) => row.blocks)).toEqual([{}, {}, {}]);
    expect(legacyRow.has(`format:${columnIds[1]!}`)).toBe(false);
    expect(cleared.merges).toHaveLength(1);

    undo.undo();
    expect(
      table(doc, tableId).rows.map((row) => row.cells[columnIds[1]!]),
    ).toEqual(['가입', '탈퇴', undefined]);
  });

  it('평문으로 쓰면 줄마다 문단이고, 같은 글이면 쓰지 않는다', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    const cell = { rowId: rowIds[0]!, columnId: columnIds[1]! };
    setPolicyCell(doc, cell, '첫 줄\n\n셋째 줄');
    const body = itemsOf(doc).get(cell.rowId)!.get(`cell:${cell.columnId}`);
    setPolicyCell(doc, cell, '첫 줄\n\n셋째 줄');
    expect(itemsOf(doc).get(cell.rowId)!.get(`cell:${cell.columnId}`)).toBe(
      body,
    );
    expect(
      table(doc, tableId).rows[0]!.blocks[cell.columnId]!.map(
        (node) => node.type,
      ),
    ).toEqual([N.paragraph, N.paragraph, N.paragraph]);
    expect(table(doc, tableId).rows[0]!.cells[cell.columnId]).toBe(
      '첫 줄\n\n셋째 줄',
    );
  });
});

describe('정책 셀 병합', () => {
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

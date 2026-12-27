import { POLICY_ROW_LIMIT, PolicyItemType } from '@polaris/schema';
import { generateNKeysBetween } from 'fractional-indexing';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { checkDocument } from './json.ts';
import { mergePolicyCells, setPolicyCell } from './policy-cell-commands.ts';
import {
  addPolicyColumn,
  deletePolicyColumns,
  movePolicyColumn,
  renamePolicyColumn,
  setPolicyColumnWidth,
} from './policy-column-commands.ts';
import {
  deletePolicyRows,
  movePolicyRow,
  setPolicyRowHeight,
} from './policy-row-commands.ts';
import {
  selectPolicyRowName,
  selectPolicySummary,
  selectPolicyTable,
} from './policy-selectors.ts';
import {
  addPolicyRow,
  addPolicyTable,
  deletePolicyTable,
  updatePolicyTable,
} from './policy-table-commands.ts';
import { projectDocument } from './projection.ts';
import { newDoc, setup, table } from './policy-test-fixture.ts';
import { itemsOf, ItemKey, type ItemValue } from './structure.ts';

const ORIGIN = {};
const COLUMN_WIDTH = 240;

function sync(from: Y.Doc, to: Y.Doc): void {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));
}

/** 명령을 하나씩 부르면 느려서 행을 한 트랜잭션에 직접 넣는다 */
function fillRows(doc: Y.Doc, tableId: string, count: number): void {
  const last = [...itemsOf(doc).values()]
    .map((item) => String(item.get(ItemKey.Pos)))
    .sort()
    .at(-1);
  const keys = generateNKeysBetween(last ?? null, null, count);
  doc.transact(() => {
    for (const pos of keys) {
      const row = new Y.Map<ItemValue>();
      itemsOf(doc).set(crypto.randomUUID(), row);
      row.set('type', PolicyItemType.enum.policy_row);
      row.set('table', tableId);
      row.set(ItemKey.Pos, pos);
    }
  });
}

describe('정책 정의표 문서 모델', () => {
  it('표 추가: 기본 열 다섯 개 · 빈 행 하나 · 위치, 정책 검증을 통과한다(POL-2)', () => {
    const doc = newDoc();
    const { tableId, rowId } = addPolicyTable(doc, {
      title: '회원',
      at: { x: 10, y: 20 },
    });
    const view = table(doc, tableId);
    expect(view.title).toBe('회원');
    expect(view.columns.map((column) => column.title)).toEqual([
      '정책 코드',
      '정책명',
      '세부 항목',
      '소개',
      '정책 정의',
    ]);
    expect(view.rows).toEqual([{ id: rowId, cells: {}, blocks: {} }]);
    expect(checkDocument(doc, 'policy').ok).toBe(true);
    expect(selectPolicySummary(doc)).toMatchObject({
      tableCount: 1,
      rowCount: 1,
    });
  });

  it('표 설정 · 표 삭제는 열 · 행 · 병합까지 함께 지우고 실행 취소로 되살린다', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    updatePolicyTable(doc, tableId, { title: '바뀐 이름', fillTone: 'info' });
    expect(table(doc, tableId)).toMatchObject({
      title: '바뀐 이름',
      fillTone: 'info',
    });
    mergePolicyCells(doc, tableId, {
      rowFrom: rowIds[0]!,
      rowTo: rowIds[1]!,
      columnFrom: columnIds[2]!,
      columnTo: columnIds[3]!,
    });
    const undo = new Y.UndoManager(itemsOf(doc), {
      trackedOrigins: new Set([ORIGIN]),
    });
    deletePolicyTable(doc, tableId, ORIGIN);
    expect(selectPolicyTable(doc, tableId)).toBeUndefined();
    expect(selectPolicySummary(doc)).toMatchObject({
      tableCount: 0,
      rowCount: 0,
    });
    undo.undo();
    expect(table(doc, tableId).rows).toHaveLength(3);
    expect(table(doc, tableId).merges).toHaveLength(1);
  });

  it('행 추가는 정책 코드를 채우지 않고, 문서 행 한도에서 멈춘다(POL-6)', () => {
    const { doc, tableId } = setup(1);
    const rowId = addPolicyRow(doc, tableId);
    expect(table(doc, tableId).rows.at(-1)).toEqual({
      id: rowId,
      cells: {},
      blocks: {},
    });
    fillRows(doc, tableId, POLICY_ROW_LIMIT - 2);
    expect(selectPolicySummary(doc).rowCount).toBe(POLICY_ROW_LIMIT);
    expect(checkDocument(doc, 'policy').ok).toBe(true);
    expect(addPolicyRow(doc, tableId)).toBeNull();
    fillRows(doc, tableId, 1);
    const check = checkDocument(doc, 'policy');
    expect(check).toEqual({ ok: false, paths: ['items'] });
  });

  it('정책 검증은 표 없는 행 · 모르는 종류를 거절한다', () => {
    const doc = newDoc();
    doc.transact(() => {
      const row = new Y.Map<ItemValue>();
      itemsOf(doc).set(crypto.randomUUID(), row);
      row.set('type', 'policy_relation');
      row.set(ItemKey.Pos, 'a0');
    });
    expect(checkDocument(doc, 'policy').ok).toBe(false);
    expect(checkDocument(doc).ok).toBe(true);
  });

  it('행 선택 삭제는 바로 지우고 끝 행이 지워진 병합도 지운다(POL-13 · 23)', () => {
    const { doc, tableId, rowIds, columnIds } = setup();
    mergePolicyCells(doc, tableId, {
      rowFrom: rowIds[0]!,
      rowTo: rowIds[1]!,
      columnFrom: columnIds[2]!,
      columnTo: columnIds[3]!,
    });
    expect(deletePolicyRows(doc, [rowIds[1]!, rowIds[2]!], ORIGIN)).toBe(2);
    const view = table(doc, tableId);
    expect(view.rows.map((row) => row.id)).toEqual([rowIds[0]]);
    expect(view.merges).toEqual([]);
  });

  it('정책 행 이름은 정책 코드 · 정책명 칸이고, 지운 행은 없다(연결 패널 머리)', () => {
    const { doc, tableId, rowIds } = setup(1);
    const [codeColumn, nameColumn] = table(doc, tableId).columns.filter(
      (column) => column.role !== undefined,
    );
    setPolicyCell(doc, { rowId: rowIds[0]!, columnId: codeColumn!.id }, 'P-1');
    setPolicyCell(doc, { rowId: rowIds[0]!, columnId: nameColumn!.id }, '보관');
    expect(selectPolicyRowName(doc, rowIds[0]!)).toEqual({
      tableId,
      code: 'P-1',
      name: '보관',
    });
    deletePolicyRows(doc, [rowIds[0]!], ORIGIN);
    expect(selectPolicyRowName(doc, rowIds[0]!)).toBeUndefined();
  });

  it('열은 최소 하나 남고, 더하기 · 이름 변경 · 이동이 된다(POL-23 · 24 · 25)', () => {
    const { doc, tableId, columnIds } = setup(1);
    expect(deletePolicyColumns(doc, tableId, columnIds)).toBe(false);
    expect(deletePolicyColumns(doc, tableId, columnIds.slice(1))).toBe(true);
    const added = addPolicyColumn(doc, tableId, '새 열')!;
    renamePolicyColumn(doc, added, '비고');
    movePolicyColumn(doc, added, 0);
    expect(table(doc, tableId).columns.map((column) => column.title)).toEqual([
      '비고',
      '정책 코드',
    ]);
  });

  it('열 이름을 같은 이름으로 고치면 문서를 쓰지 않는다(POL-25)', () => {
    const { doc, tableId } = setup();
    const columnId = table(doc, tableId).columns[0]!.id;
    const title = table(doc, tableId).columns[0]!.title;
    const updates = vi.fn();
    doc.on('update', updates);
    expect(renamePolicyColumn(doc, columnId, title)).toBe(true);
    expect(updates).not.toHaveBeenCalled();
  });

  it('열 너비는 고친 그 열에만 저장되고, 없는 열이나 다른 종류의 항목에는 쓰지 않는다(POL-26)', () => {
    const { doc, tableId, columnIds, rowIds } = setup();
    const other = addPolicyTable(doc, { title: '다른 표', at: { x: 0, y: 0 } });
    const before = {
      columns: table(doc, tableId).columns,
      other: table(doc, other.tableId).columns,
    };
    expect(setPolicyColumnWidth(doc, columnIds[1]!, COLUMN_WIDTH)).toBe(true);
    expect(table(doc, tableId).columns).toEqual(
      before.columns.map((column) =>
        column.id === columnIds[1]
          ? { ...column, width: COLUMN_WIDTH }
          : column,
      ),
    );
    expect(table(doc, other.tableId).columns).toEqual(before.other);

    const updates = vi.fn();
    doc.on('update', updates);
    expect(setPolicyColumnWidth(doc, crypto.randomUUID(), COLUMN_WIDTH)).toBe(
      false,
    );
    expect(setPolicyColumnWidth(doc, rowIds[0]!, COLUMN_WIDTH)).toBe(false);
    expect(() => setPolicyColumnWidth(doc, columnIds[0]!, 0)).toThrow();
    expect(updates).not.toHaveBeenCalled();
  });

  it('행 이동 · 높이는 표 안 순서만 바꾸고 다른 표 행과 섞이지 않는다(POL-24 · 26)', () => {
    const { doc, tableId, rowIds } = setup();
    const other = addPolicyTable(doc, { title: '다른 표', at: { x: 0, y: 0 } });
    movePolicyRow(doc, rowIds[2]!, 0);
    movePolicyRow(doc, rowIds[0]!, 2);
    setPolicyRowHeight(doc, rowIds[1]!, 64);
    expect(table(doc, tableId).rows.map((row) => row.id)).toEqual([
      rowIds[2],
      rowIds[1],
      rowIds[0],
    ]);
    expect(table(doc, tableId).rows[1]?.height).toBe(64);
    expect(table(doc, other.tableId).rows.map((row) => row.id)).toEqual([
      other.rowId,
    ]);
  });

  it('투영: 정책 행만 anchor, 이름은 정책명 칸 · 코드는 정책 코드 칸, 높이는 해시에 안 든다', () => {
    const { doc, tableId, rowIds, columnIds } = setup(2);
    setPolicyCell(
      doc,
      { rowId: rowIds[0]!, columnId: columnIds[0]! },
      'REQ-01',
    );
    setPolicyCell(
      doc,
      { rowId: rowIds[0]!, columnId: columnIds[1]! },
      '가입 조건',
    );
    deletePolicyRows(doc, [rowIds[1]!]);
    const project = () => {
      const check = checkDocument(doc, 'policy');
      if (!check.ok) {
        throw new Error(check.paths.join(','));
      }
      return projectDocument(check.content, 'policy').anchors;
    };
    const anchors = project();
    expect(anchors.map(({ content: _c, ...rest }) => rest)).toEqual([
      {
        itemKey: rowIds[0],
        kind: 'policy_row',
        label: '가입 조건',
        code: 'REQ-01',
        deleted: false,
        reviewMark: null,
      },
      {
        itemKey: rowIds[1],
        kind: 'policy_row',
        label: '',
        code: null,
        deleted: true,
        reviewMark: null,
      },
    ]);
    setPolicyRowHeight(doc, rowIds[0]!, 80);
    expect(project()[0]?.content).toBe(anchors[0]?.content);
    expect(table(doc, tableId).rows).toHaveLength(1);
  });

  it('두 문서: 서로 다른 셀을 동시에 고치면 둘 다 남는다', () => {
    const { doc, tableId, rowIds, columnIds } = setup(1);
    const other = new Y.Doc();
    sync(doc, other);
    setPolicyCell(doc, { rowId: rowIds[0]!, columnId: columnIds[1]! }, '내 값');
    setPolicyCell(
      other,
      { rowId: rowIds[0]!, columnId: columnIds[2]! },
      '팀원 값',
    );
    sync(doc, other);
    sync(other, doc);
    expect(table(doc, tableId).rows[0]?.cells).toEqual({
      [columnIds[1]!]: '내 값',
      [columnIds[2]!]: '팀원 값',
    });
    expect(table(other, tableId)).toEqual(table(doc, tableId));
  });
});

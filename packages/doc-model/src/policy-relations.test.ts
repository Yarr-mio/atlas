import { PolicyRelationKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { checkDocument } from './json.ts';
import {
  addPolicyRelation,
  canRelatePolicy,
  deletePolicyRelation,
  renamePolicyRelation,
  setPolicyRelationEnds,
  setPolicyRelationShape,
} from './policy-relation-commands.ts';
import { selectPolicyRelations } from './policy-relations.ts';
import { deletePolicyRows } from './policy-row-commands.ts';
import { selectPolicySummary } from './policy-selectors.ts';
import { addPolicyTable, deletePolicyTable } from './policy-table-commands.ts';
import { setup } from './policy-test-fixture.ts';
import { projectDocument } from './projection.ts';
import { itemsOf } from './structure.ts';

const ORIGIN = {};
const { row, table } = PolicyRelationKind.enum;

function undoOf(doc: Y.Doc): Y.UndoManager {
  return new Y.UndoManager(itemsOf(doc), {
    trackedOrigins: new Set([ORIGIN]),
  });
}

function withSecondTable() {
  const base = setup();
  const second = addPolicyTable(base.doc, {
    title: '공고',
    at: { x: 900, y: 0 },
  });
  return { ...base, secondTableId: second.tableId, secondRowId: second.rowId! };
}

describe('정책 관계선 문서 모델', () => {
  it('같은 표 안 두 행을 이으면 행 관계가 생기고 개수 · 저장 검증에 반영된다(AC-PE-15)', () => {
    const { doc, tableId, rowIds } = setup();
    const id = addPolicyRelation(doc, {
      kind: row,
      from: rowIds[0]!,
      to: rowIds[1]!,
      title: '참조',
    });
    expect(id).not.toBeNull();
    expect(selectPolicyRelations(doc)).toEqual([
      {
        id,
        kind: row,
        from: { id: rowIds[0], table: tableId },
        to: { id: rowIds[1], table: tableId },
        title: '참조',
      },
    ]);
    expect(selectPolicySummary(doc)).toMatchObject({
      tableRelationCount: 0,
      rowRelationCount: 1,
    });
    const check = checkDocument(doc, 'policy');
    expect(check.ok).toBe(true);
  });

  it('표 머리끼리 이으면 표 관계, 자기 자신 · 같은 쌍(방향 무관) · 종류가 다른 끝은 막는다', () => {
    const { doc, tableId, rowIds, secondTableId } = withSecondTable();
    expect(
      addPolicyRelation(doc, { kind: table, from: tableId, to: secondTableId }),
    ).not.toBeNull();
    expect(
      addPolicyRelation(doc, { kind: table, from: secondTableId, to: tableId }),
    ).toBeNull();
    expect(
      addPolicyRelation(doc, { kind: table, from: tableId, to: tableId }),
    ).toBeNull();
    expect(
      addPolicyRelation(doc, { kind: row, from: rowIds[0]!, to: rowIds[0]! }),
    ).toBeNull();
    expect(
      canRelatePolicy(doc, { kind: row, from: tableId, to: rowIds[0]! }),
    ).toBe(false);
    expect(
      canRelatePolicy(doc, { kind: table, from: rowIds[0]!, to: tableId }),
    ).toBe(false);
    expect(selectPolicySummary(doc)).toMatchObject({
      tableRelationCount: 1,
      rowRelationCount: 0,
    });
  });

  it('끝을 다른 행으로 옮기면 대상이 바뀌고, 막힌 대상이면 제자리다(POL-15)', () => {
    const { doc, rowIds, secondRowId } = withSecondTable();
    const [first, second, third] = rowIds as [string, string, string];
    const id = addPolicyRelation(doc, { kind: row, from: first, to: second })!;
    addPolicyRelation(doc, { kind: row, from: first, to: third });

    expect(setPolicyRelationEnds(doc, id, { from: first, to: third })).toBe(
      false,
    );
    expect(setPolicyRelationEnds(doc, id, { from: first, to: first })).toBe(
      false,
    );
    expect(
      setPolicyRelationEnds(doc, id, { from: first, to: secondRowId }),
    ).toBe(true);
    const moved = selectPolicyRelations(doc).find((r) => r.id === id);
    expect(moved?.to.id).toBe(secondRowId);
    expect(moved?.to.table).not.toBe(moved?.from.table);
  });

  it('이름 · 곡선 · 이름 위치를 저장하고 연결 삭제는 실행 취소로 되살린다', () => {
    const { doc, rowIds } = setup();
    const id = addPolicyRelation(doc, {
      kind: row,
      from: rowIds[0]!,
      to: rowIds[1]!,
    })!;
    const undo = undoOf(doc);
    renamePolicyRelation(doc, id, '선행', ORIGIN);
    setPolicyRelationShape(
      doc,
      id,
      { bend: { x: 30, y: -10 }, labelAt: 1.4 },
      ORIGIN,
    );
    expect(selectPolicyRelations(doc)[0]).toMatchObject({
      title: '선행',
      bend: { x: 30, y: -10 },
      labelAt: 1,
    });
    expect(checkDocument(doc, 'policy').ok).toBe(true);

    undo.stopCapturing();
    expect(deletePolicyRelation(doc, id, ORIGIN)).toBe(true);
    expect(selectPolicyRelations(doc)).toHaveLength(0);
    undo.undo();
    expect(selectPolicyRelations(doc)).toHaveLength(1);
  });

  it('끝 행 · 표를 지우면 관계선이 숨고, 실행 취소로 함께 돌아온다', () => {
    const { doc, tableId, rowIds, secondTableId } = withSecondTable();
    addPolicyRelation(doc, { kind: row, from: rowIds[0]!, to: rowIds[1]! });
    addPolicyRelation(doc, { kind: table, from: tableId, to: secondTableId });
    const undo = undoOf(doc);

    deletePolicyRows(doc, [rowIds[1]!], ORIGIN);
    expect(selectPolicyRelations(doc).map((r) => r.kind)).toEqual([table]);
    undo.undo();
    expect(selectPolicyRelations(doc)).toHaveLength(2);

    deletePolicyTable(doc, tableId, ORIGIN);
    expect(selectPolicyRelations(doc)).toHaveLength(0);
    undo.undo();
    expect(selectPolicyRelations(doc)).toHaveLength(2);
  });

  it('관계선은 문서 안 연결이라 anchor · link로 투영하지 않는다', () => {
    const { doc, rowIds } = setup();
    addPolicyRelation(doc, { kind: row, from: rowIds[0]!, to: rowIds[1]! });
    const check = checkDocument(doc, 'policy');
    if (!check.ok) {
      throw new Error('검증 실패');
    }
    const projection = projectDocument(check.content, 'policy');
    expect(projection.anchors).toHaveLength(rowIds.length);
    expect(projection.links).toHaveLength(0);
  });
});

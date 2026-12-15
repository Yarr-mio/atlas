import type { PolicyRelationView } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import {
  reconnectedEnds,
  relationEdge,
  relationPairOf,
  rowDropHandle,
  tableHeadHandles,
} from '@/editors/policy/relations/lib/relation-connection';

const relation: PolicyRelationView = {
  id: 'r',
  kind: 'row',
  from: { id: 'a', table: 'T' },
  to: { id: 'b', table: 'T' },
  title: '',
};

describe('관계 연결점 해석', () => {
  it('표 머리끼리는 표 관계, 행끼리는 행 관계, 섞이면 막는다', () => {
    expect(
      relationPairOf({
        source: 'T',
        sourceHandle: 'T',
        target: 'U',
        targetHandle: 'U',
      }),
    ).toEqual({ kind: 'table', from: 'T', to: 'U' });
    expect(
      relationPairOf({
        source: 'T',
        sourceHandle: 'a',
        target: 'T',
        targetHandle: 'b',
      }),
    ).toEqual({ kind: 'row', from: 'a', to: 'b' });
    expect(
      relationPairOf({
        source: 'T',
        sourceHandle: 'T',
        target: 'U',
        targetHandle: 'c',
      }),
    ).toBeNull();
  });

  it('행 놓는 자리(행 전체)는 그 행을 가리키고, 표 머리와 섞이면 막는다(결정 11)', () => {
    expect(
      relationPairOf({
        source: 'T',
        sourceHandle: 'a',
        target: 'U',
        targetHandle: rowDropHandle('c'),
      }),
    ).toEqual({ kind: 'row', from: 'a', to: 'c' });
    expect(
      relationPairOf({
        source: 'T',
        sourceHandle: 'T',
        target: 'U',
        targetHandle: rowDropHandle('c'),
      }),
    ).toBeNull();
  });

  it('표 머리 왼쪽 연결점도 그 표를 가리키고, 표 관계선 끝은 양옆 한 쌍이다(D11)', () => {
    expect(
      relationPairOf({
        source: 'T',
        sourceHandle: 'T',
        target: 'U',
        targetHandle: tableHeadHandles('U').left,
      }),
    ).toEqual({ kind: 'table', from: 'T', to: 'U' });
    const edge = relationEdge({
      id: 'r',
      kind: 'table',
      from: { id: 'T', table: 'T' },
      to: { id: 'U', table: 'U' },
      title: '',
    });
    expect(edge.targetHandle).toEqual(tableHeadHandles('U'));
    expect(relationEdge(relation).targetHandle).toBe('b');
  });

  it('다시 잇기는 남은 끝을 두고 옮긴 끝만 바꾼다', () => {
    expect(
      reconnectedEnds(relation, { kind: 'row', from: 'a', to: 'c' }),
    ).toEqual({ from: 'a', to: 'c' });
    expect(
      reconnectedEnds(relation, { kind: 'row', from: 'b', to: 'c' }),
    ).toEqual({ from: 'c', to: 'b' });
    expect(
      reconnectedEnds(relation, { kind: 'table', from: 'T', to: 'U' }),
    ).toBeNull();
  });
});

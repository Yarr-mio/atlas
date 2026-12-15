import { describe, expect, it } from 'vitest';
import {
  childrenOf,
  parentsOf,
  pickOf,
  stepInto,
} from '@/editors/design-canvas/selection/lib/pick';
import { NODES } from '@/editors/design-canvas/selection/lib/test-nodes';

const byId = new Map(NODES.map((node) => [node.id, node]));
const none = new Set<string>();

describe('그룹 안 고르기 (CV-11)', () => {
  it('누르기는 가장 바깥 그룹, ⌘/Ctrl은 가장 안쪽 레이어', () => {
    expect(pickOf(byId, 'R', { deep: false, selected: none })).toBe('G');
    expect(pickOf(byId, 'R', { deep: true, selected: none })).toBe('R');
  });

  it('그룹 안을 고른 채로 누르면 그 단계에서 고른다', () => {
    expect(pickOf(byId, 'R', { deep: false, selected: new Set(['R']) })).toBe(
      'R',
    );
    expect(pickOf(byId, 'R', { deep: false, selected: new Set(['T']) })).toBe(
      'G',
    );
  });

  it('더블클릭은 고른 그룹 · 프레임의 한 단계 안쪽(누른 쪽)', () => {
    expect(stepInto(byId, new Set(['G']), 'R')).toBe('R');
    expect(stepInto(byId, new Set(['F']), 'R')).toBe('G');
    expect(stepInto(byId, none, 'R')).toBeUndefined();
    expect(stepInto(byId, new Set(['R']), 'R')).toBeUndefined();
  });

  it('Enter는 자식 모두, Shift+Enter는 부모. 더 갈 곳이 없으면 그대로', () => {
    expect(childrenOf(NODES, new Set(['F']))).toEqual(new Set(['G', 'T']));
    expect(childrenOf(NODES, new Set(['R']))).toBeUndefined();
    expect(parentsOf(byId, new Set(['R', 'T']))).toEqual(new Set(['G', 'F']));
    expect(parentsOf(byId, new Set(['M']))).toBeUndefined();
  });
});

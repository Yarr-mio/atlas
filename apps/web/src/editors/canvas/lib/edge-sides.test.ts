import { describe, expect, it } from 'vitest';
import {
  facingSides,
  handleIds,
  handleOf,
} from '@/editors/canvas/lib/edge-sides';

const WIDTH = 300;
const GAP = 100;
const at = (x: number) => ({ x, width: WIDTH });

describe('선 끝 쪽 고르기', () => {
  it('도착 노드가 오른쪽에 떨어져 있으면 시작 오른쪽 → 도착 왼쪽', () => {
    expect(facingSides(at(0), at(WIDTH + GAP))).toEqual({
      source: 'right',
      target: 'left',
    });
  });

  it('도착 노드가 왼쪽에 떨어져 있으면 시작 왼쪽 → 도착 오른쪽', () => {
    expect(facingSides(at(WIDTH + GAP), at(0))).toEqual({
      source: 'left',
      target: 'right',
    });
  });

  it('가로로 겹치거나 크기를 모르면 오른쪽끼리', () => {
    const loop = { source: 'right', target: 'right' };
    expect(facingSides(at(0), at(WIDTH / 2))).toEqual(loop);
    expect(facingSides(undefined, at(0))).toEqual(loop);
  });

  it('한 쌍이면 고른 쪽 id, 하나면 그대로', () => {
    const pair = { left: 'T:left', right: 'T' };
    expect(handleOf(pair, 'left')).toBe('T:left');
    expect(handleOf('a', 'left')).toBe('a');
    expect(handleOf(undefined, 'right')).toBeUndefined();
    expect(handleIds(pair)).toEqual(['T:left', 'T']);
    expect(handleIds('a')).toEqual(['a']);
  });
});

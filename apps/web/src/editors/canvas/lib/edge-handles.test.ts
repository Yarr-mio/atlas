import { describe, expect, it } from 'vitest';
import { edgeHandles } from '@/editors/canvas/lib/edge-handles';

const box = (x: number, y: number) => ({ x, y, width: 100, height: 40 });

describe('직각 선의 연결점', () => {
  it('아래 노드로는 아래 → 위, 위 노드로는 위 → 아래', () => {
    expect(edgeHandles(box(0, 0), box(20, 200))).toEqual({
      source: 'bottom',
      target: 'top',
    });
    expect(edgeHandles(box(0, 200), box(0, 0))).toEqual({
      source: 'top',
      target: 'bottom',
    });
  });

  it('옆 노드로는 마주 보는 쪽', () => {
    expect(edgeHandles(box(0, 0), box(300, 30))).toEqual({
      source: 'right',
      target: 'left',
    });
    expect(edgeHandles(box(300, 0), box(0, 0))).toEqual({
      source: 'left',
      target: 'right',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { edgeHandles, routeHandles } from '@/editors/flow/lib/edge-handles';

const box = (x: number, y: number) => ({ x, y, width: 100, height: 40 });

describe('자동 직각 연결점', () => {
  it('아래 단계로는 아래 → 위, 위 단계로는 위 → 아래', () => {
    expect(edgeHandles(box(0, 0), box(20, 200))).toEqual({
      source: 'bottom',
      target: 'top',
    });
    expect(edgeHandles(box(0, 200), box(0, 0))).toEqual({
      source: 'top',
      target: 'bottom',
    });
  });

  it('옆 단계로는 마주 보는 쪽', () => {
    expect(edgeHandles(box(0, 0), box(300, 30))).toEqual({
      source: 'right',
      target: 'left',
    });
    expect(edgeHandles(box(300, 0), box(0, 0))).toEqual({
      source: 'left',
      target: 'right',
    });
  });

  it('가로 우선은 옆으로 나가 위로 들어가고, 세로 우선은 아래로 나가 옆으로 들어간다', () => {
    expect(routeHandles('horizontal', box(0, 0), box(300, 200))).toEqual({
      source: 'right',
      target: 'top',
    });
    expect(routeHandles('vertical', box(300, 0), box(0, 200))).toEqual({
      source: 'bottom',
      target: 'right',
    });
    expect(routeHandles('smooth', box(0, 0), box(0, 200))).toEqual({
      source: 'bottom',
      target: 'top',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { routeHandles } from '@/editors/flow/lib/edge-handles';

const box = (x: number, y: number) => ({ x, y, width: 100, height: 40 });

describe('경로 종류별 연결점', () => {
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

import { describe, expect, it } from 'vitest';
import { diamondPoints } from '@/editors/design-canvas/lib/diamond';

describe('diamondPoints', () => {
  it('원점 상자: 노드 안 좌표', () => {
    expect(diamondPoints({ x: 0, y: 0, width: 100, height: 60 })).toBe(
      '50,0 100,30 50,60 0,30',
    );
  });

  it('옮긴 상자: 기준점만큼 밀린다', () => {
    expect(diamondPoints({ x: 10, y: 20, width: 100, height: 60 })).toBe(
      '60,20 110,50 60,80 10,50',
    );
  });

  it('크기 0은 한 점', () => {
    expect(diamondPoints({ x: 5, y: 5, width: 0, height: 0 })).toBe(
      '5,5 5,5 5,5 5,5',
    );
  });
});

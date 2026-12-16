import { describe, expect, it } from 'vitest';
import {
  percentPoint,
  regionBetween,
  withRegionField,
} from '@/editors/design-canvas/panel/linked-spec/lib/region-drag';

const FRAME = { left: 100, top: 50, width: 200, height: 100 };

describe('이미지 영역 끌기 (SP-5)', () => {
  it('화면 좌표를 이미지 % 점으로 바꾸고 밖은 가장자리로 자른다', () => {
    expect(percentPoint(FRAME, 150, 75)).toEqual({ x: 25, y: 25 });
    expect(percentPoint(FRAME, 0, 500)).toEqual({ x: 0, y: 100 });
  });

  it('끈 방향과 상관없이 왼쪽 위 · 너비 · 높이를 정수 %로 만든다', () => {
    expect(regionBetween({ x: 60.4, y: 70 }, { x: 10.2, y: 20.6 })).toEqual({
      left: 10,
      top: 21,
      width: 50,
      height: 49,
    });
    expect(regionBetween({ x: 10, y: 10 }, { x: 10.2, y: 40 })).toBeNull();
  });

  it('% 칸을 바꾸면 이미지 밖으로 나가지 않게 다른 칸을 맞춘다', () => {
    expect(withRegionField(null, 'left', 10)).toEqual({
      left: 10,
      top: 0,
      width: 90,
      height: 100,
    });
    const region = { left: 10, top: 20, width: 40, height: 30 };
    expect(withRegionField(region, 'top', 90)).toMatchObject({
      top: 90,
      height: 10,
    });
    expect(withRegionField(region, 'width', 120)).toMatchObject({ width: 90 });
    expect(withRegionField(region, 'height', -5)).toMatchObject({ height: 0 });
  });
});
